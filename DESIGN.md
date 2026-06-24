# Resonance — Local Voice Assistant

A fully local, private voice + text assistant: **Whisper (STT) → Local LLM (Ollama/LM Studio) → TTS**, with a web UI that supports normal text chat and a toggle for hands-free voice conversation. Every response appears as **both streamed text on screen and spoken audio**.

Target hardware: **MacBook Air M4, 24 GB** — so every component is chosen for low memory + Apple Silicon acceleration, and the pipeline is streamed to keep latency low.

---

## 1. Goals & Constraints

| Goal | Decision |
|------|----------|
| 100% local / offline | No cloud APIs. Whisper, LLM, TTS all run on-device. |
| Low latency on M4 | Streamed, pipelined: LLM tokens → sentence chunks → TTS, so audio starts before the full reply is generated. |
| Low memory footprint | Small models by default; only one LLM resident; STT/TTS are <1 GB combined. |
| Text **and** voice mode | Single UI with a mode toggle. Text mode = type/read. Voice mode = hands-free (VAD endpointing). |
| Dual output | Every assistant turn renders streamed text **and** plays synthesized speech. |
| Prototype-first | Pick the simplest robust option per component; note the "upgrade path" for quality later. |

### Memory budget (rough, 24 GB total)
| Component | Default | Notes |
|-----------|---------|-------|
| LLM | **`gemma4` (9.6 GB)** — chosen default | Best quality, already installed. With Whisper (~1 GB) + Piper (~0.1 GB) + backend/OS/browser this still fits 24 GB. If the voice loop feels slow, drop to `qwen2.5:7b` or `llama3.2:3b` (env swap). |
| Whisper STT | `small`/`base` → ~0.5–1 GB | faster-whisper int8 or mlx-whisper. |
| Piper TTS | ~0.1 GB | Tiny ONNX voice model. |
| Backend + OS + browser | ~4–6 GB | Comfortable headroom remains. |

---

## 2. Component Choices (and why)

### Speech-to-Text — **faster-whisper** (default), mlx-whisper (upgrade)
- **faster-whisper** (CTranslate2): trivial Python API, int8 quantization, fast on CPU, stable. Default model `small.en` (or `base.en` for lowest latency).
- **mlx-whisper** (Apple MLX): uses the M4 GPU/Neural Engine — fastest on Apple Silicon. Swap-in upgrade behind the same interface.
- Endpointing (when has the user stopped talking) is done **client-side** with Silero VAD to offload the backend — see §4.

### LLM — **Ollama** via its OpenAI-compatible API
- Already installed. Endpoint: `http://localhost:11434/v1` (OpenAI-compatible) or native `/api/chat`.
- We code against the **OpenAI-compatible** surface so **LM Studio** (`http://localhost:1234/v1`) is a drop-in alternative — just an env var change.
- Streaming token output is required (drives both the on-screen text and the TTS pipeline).
- **Default model: `gemma4`** (already installed, best quality). Configurable via env; `qwen2.5:7b` / `llama3.2:3b` available as lower-latency swaps if voice feels sluggish.

### Text-to-Speech — **Piper** (default), Kokoro-82M (upgrade), macOS `say` (fallback)
- **Piper**: small, fast, CPU-friendly, streams audio, good quality. Optimal for an M4 prototype.
- **Kokoro-82M**: higher quality, still fast — upgrade path behind the same `TTSEngine` interface.
- **macOS `say`**: zero-dependency fallback if model download fails (`say -o out.aiff`).
- Synthesis is **sentence-by-sentence** so the first sentence speaks while the LLM is still generating.

### Backend — **Python + FastAPI**
- One process orchestrates STT → LLM → TTS. WebSocket for the real-time voice loop; HTTP + SSE for text chat. Serves the built frontend.

### Frontend — **React + Vite + Tailwind**
- Single page: chat transcript, text input, and a **Voice/Text mode toggle**. Mic capture + VAD + audio playback queue. `node` is installed.
- (Simplicity alternative: a single static HTML/JS file served by FastAPI — same WS contract. We'll go React for a clean prototype UX.)

---

## 3. Architecture Overview

```
┌──────────────────────────── Browser (React) ────────────────────────────┐
│  Chat transcript UI   [Text ⇄ Voice toggle]   Text input                 │
│  Mic capture (AudioWorklet) ─ Silero VAD (@ricky0123/vad-web)            │
│  Audio playback queue (Web Audio)                                        │
└───────▲───────────────────────────────────┬──────────────────────────────┘
        │ WS: audio in, text+audio out       │ HTTP/SSE: text chat
        │                                     │
┌───────┴─────────────────────────────────────▼──────────────────────────┐
│                        FastAPI backend (orchestrator)                    │
│                                                                          │
│   /ws/voice  ──►  STT (faster-whisper)  ──►  LLM client (stream)         │
│                                                  │                       │
│                                          sentence chunker               │
│                                                  │                       │
│                                          TTS (Piper) ──► PCM/WAV chunks  │
│                        ◄── stream: {transcript, tokens, audio} ──────────┤
│   /chat (SSE) ──► LLM client (stream tokens) ──► (optional TTS)           │
└───────────────────────────────────┬──────────────────────────────────────┘
                                     │ HTTP (OpenAI-compatible)
                              ┌──────▼───────┐
                              │ Ollama /     │   localhost:11434  (or
                              │ LM Studio    │   LM Studio :1234)
                              └──────────────┘
```

### Core abstractions (swap-friendly)
```
STTEngine.transcribe(pcm16) -> str                 # faster-whisper | mlx-whisper
LLMClient.stream(messages)  -> Iterator[str]       # Ollama | LM Studio (OpenAI API)
TTSEngine.synthesize(text)  -> Iterator[bytes]     # Piper | Kokoro | macOS say
```
Each is selected via config/env; the orchestrator depends only on the interface.

---

## 4. Data Flow

### Voice conversation (hands-free)
1. User toggles **Voice mode**. Browser opens `/ws/voice`, starts mic capture via AudioWorklet (16 kHz mono PCM).
2. **Silero VAD in the browser** detects speech start/stop. On utterance end, the buffered PCM is sent over the WebSocket. (Barge-in: if the user starts speaking while TTS is playing, playback is cut.)
3. Backend runs **Whisper** → transcript. Sends `{type: "transcript", text}` so the UI shows what was heard.
4. Transcript appended to conversation; **LLM streams** tokens. Each token is forwarded as `{type: "token", text}` for live on-screen text.
5. A **sentence chunker** accumulates tokens; on sentence boundary it calls **TTS**, streaming `{type: "audio", seq, pcm}` frames back.
6. Browser plays audio chunks in order via a queue; text + audio stay roughly in sync. `{type: "done"}` ends the turn; mic re-arms for the next utterance.

### Text chat
1. POST `/chat` with the message. Server streams tokens back via **SSE**; UI renders them live.
2. A **"speak responses"** switch (on by default in voice mode, optional in text mode) routes the same text through TTS and plays it.

### Latency strategy
- **Pipeline, don't wait**: time-to-first-audio ≈ STT + LLM-first-sentence + TTS-first-sentence, not the full reply.
- Keep the LLM **warm** (`keep_alive`) so there's no reload stall.
- Small default models; quantized STT; sentence-level TTS.

---

## 5. WebSocket / API Contract

**`/ws/voice`** (binary + JSON frames)
- Client → server: binary PCM16 frames (or one blob per utterance) + `{type:"end_utterance"}`; `{type:"barge_in"}` on interrupt.
- Server → client:
  - `{type:"transcript", text}`
  - `{type:"token", text}`
  - `{type:"audio", seq, format:"pcm16|wav", data:<base64|binary>}`
  - `{type:"done"}` / `{type:"error", message}`

**`POST /chat`** → `text/event-stream`
- Body: `{messages:[...], speak:bool}`. Emits `data: {token}` events, then `data: [DONE]`.

**`GET /api/models`** → list Ollama models (for a UI model picker).
**`GET /health`** → component readiness (LLM reachable, STT/TTS loaded).

---

## 6. Project Structure
```
resonance_locale/
├── DESIGN.md
├── backend/
│   ├── pyproject.toml            # uv-managed venv
│   ├── app/
│   │   ├── main.py               # FastAPI app, routes, static serving
│   │   ├── config.py             # env-driven settings
│   │   ├── ws_voice.py           # voice WebSocket orchestration
│   │   ├── chat.py               # SSE text chat
│   │   ├── stt/                  # STTEngine + faster_whisper impl
│   │   ├── llm/                  # LLMClient (OpenAI-compatible)
│   │   ├── tts/                  # TTSEngine + piper impl
│   │   └── pipeline.py           # sentence chunker + orchestration
│   └── models/                   # downloaded Piper voice, whisper cache
├── frontend/
│   ├── package.json              # Vite + React + Tailwind
│   └── src/
│       ├── App.tsx               # layout, mode toggle
│       ├── components/Chat.tsx, VoiceControls.tsx, Message.tsx
│       ├── lib/audio.ts          # capture (AudioWorklet) + playback queue
│       ├── lib/vad.ts            # Silero VAD wrapper
│       └── lib/ws.ts, sse.ts     # transport
└── README.md                     # run instructions
```

---

## 7. Tech Stack Summary
| Layer | Choice | Alt / upgrade |
|-------|--------|---------------|
| STT | faster-whisper `small.en` (int8) | mlx-whisper (M4 GPU) |
| LLM runtime | Ollama (OpenAI-compatible API) | LM Studio (env swap) |
| LLM model | **`gemma4`** (default) | `qwen2.5:7b` / `llama3.2:3b` (lower latency) |
| TTS | Piper | Kokoro-82M / macOS `say` |
| VAD | Silero (browser, `@ricky0123/vad-web`) | server-side silero |
| Backend | FastAPI + uvicorn, `uv` env | — |
| Frontend | React + Vite + Tailwind | static HTML/JS |
| Transport | WebSocket (voice), SSE (text) | — |

---

## 8. Execution Plan (phased)
> **Workflow: one git commit per milestone.** Each phase below ends with a verified, committed checkpoint.

0. **Design & docs** — `DESIGN.md` + `README.md`. _(this commit)_
1. **Backend skeleton** — FastAPI, config, `/health`, `/api/models`; LLM client streaming against Ollama; verify `/chat` SSE from CLI. → commit.
2. **TTS** — Piper integration; `/chat` `speak` path produces audio; verify a spoken sentence. → commit.
3. **STT** — faster-whisper; a `/transcribe` test endpoint over an uploaded WAV. → commit.
4. **Voice WS pipeline** — wire STT → LLM (stream) → sentence chunker → TTS streaming over `/ws/voice`. → commit.
5. **Frontend** — chat UI + SSE text mode; then mic capture + VAD + audio playback queue + voice toggle + barge-in. → commit.
6. **Polish** — model picker, "speak responses" switch, latency tuning (warm model, chunk sizes), error/empty states. → commit.

### Risks / mitigations
- **TTS latency spikes** → sentence-level streaming + small Piper voice; fallback to `say`.
- **VAD false triggers** → tune Silero threshold + min-silence; push-to-talk fallback button.
- **Memory pressure with `gemma4` + everything** → default to a 3B model for voice; one resident LLM; `keep_alive` tuned.
- **mlx/Piper install friction on macOS** → faster-whisper + Piper are the safe defaults; document `ffmpeg` (already installed) usage.
