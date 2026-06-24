# Resonance 🎙️

A **100% local, private voice + text assistant** for your Mac. Speak or type — every reply streams back as **on-screen text and spoken audio**. No cloud, no API keys, nothing leaves your machine.

```
🎤 mic → VAD → Whisper (STT) → Ollama LLM → Piper (TTS) → 🔊 + 💬 on screen
```

> **Status:** 🚧 Prototype in progress. See [DESIGN.md](DESIGN.md) for the full technical architecture and phased build plan.

---

## Features
- **Text chat** — type and read streamed replies.
- **Voice conversation** — toggle hands-free mode; speak naturally, the assistant listens (VAD endpointing), thinks, and talks back.
- **Dual output** — responses always render as both streamed text and synthesized speech.
- **Fully local** — Whisper STT, a local LLM (Ollama / LM Studio), and Piper TTS — all on-device.
- **Low-latency, pipelined** — speech starts on the first sentence while the LLM is still generating.

## Architecture (short version)
| Layer | Default | Swap-in alternative |
|-------|---------|---------------------|
| Speech-to-Text | faster-whisper `small.en` | mlx-whisper (M4 GPU) |
| LLM runtime | Ollama (OpenAI-compatible API) | LM Studio (env var) |
| LLM model | `gemma4` | `qwen2.5:7b` / `llama3.2:3b` |
| Text-to-Speech | Kokoro-82M | Piper / macOS `say` |
| Voice activity detection | Silero (in browser) | server-side Silero |
| Backend | FastAPI (WebSocket + SSE) | — |
| Frontend | React + Vite + Tailwind | — |

Full details, data flow, and API contracts are in [DESIGN.md](DESIGN.md).

## Requirements
- **macOS on Apple Silicon** (built/tuned for MacBook Air M4, 24 GB).
- [Ollama](https://ollama.com) running locally (`ollama serve`), or LM Studio.
- Python 3.11+ and `ffmpeg` (`brew install ffmpeg`).
- Node.js 18+ (for the frontend).

## Getting started
```bash
# 1. Pull the default model (already installed if you have it)
ollama pull gemma4

# 2. Backend
cd backend
uv sync                                    # create venv + install deps
./scripts/download_kokoro.sh               # fetch the Kokoro voice (~310MB, default)
# ./scripts/download_voice.sh              # optional: Piper voice (lighter fallback)
uv run uvicorn app.main:app --reload --port 8000

# 3. Frontend (separate terminal)
cd frontend
npm install              # also copies VAD/ONNX assets into public/ (offline)
npm run dev              # open the UI at http://localhost:5173
```

The frontend dev server proxies API + WebSocket calls to the backend on
`:8000`, so you only ever open `http://localhost:5173`. Voice mode needs
microphone permission (granted on `localhost` without HTTPS).

## Configuration
Copy `backend/.env.example` to `backend/.env` and edit. Swapping your local LLM
backend is a **single line**:

```bash
# backend/.env
LLM_PROVIDER=lmstudio     # ollama (default) | lmstudio | custom
```

| Var | Default | Purpose |
|-----|---------|---------|
| `LLM_PROVIDER` | `ollama` | `ollama` (:11434) · `lmstudio` (:1234) · `custom` |
| `LLM_BASE_URL` | _(derived)_ | Explicit URL; only for `LLM_PROVIDER=custom` |
| `LLM_MODEL` | `gemma4` | Model name (Ollama: `ollama list`; LM Studio: loaded model id) |
| `STT_MODEL` | `small.en` | Whisper model size |
| `TTS_ENGINE` | `kokoro` | `kokoro` (natural) · `piper` (faster) · `say` (macOS) |
| `TTS_KOKORO_VOICE` | `af_heart` | Kokoro voice (e.g. `af_bella`, `am_michael`, `bf_emma`) |

## Usage
- Open the UI → type a message for **text chat**, or hit the **Voice** toggle for hands-free conversation.
- In voice mode, just start speaking; pause to let the assistant respond. Start speaking again to interrupt it (barge-in).

## Privacy
Everything runs locally. No audio, transcripts, or messages are sent to any external service.

## License
TBD.
