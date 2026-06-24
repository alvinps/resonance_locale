"""Voice conversation WebSocket: STT -> LLM (stream) -> sentence TTS.

Protocol
--------
Client -> server:
  - binary frames: raw little-endian PCM16 mono audio for the current utterance
  - {"type": "config", "sample_rate": 16000}   (optional; defaults to 16k)
  - {"type": "end_utterance"}                  process buffered audio
  - {"type": "barge_in"}                        cancel the in-flight response

Server -> client:
  - {"type": "transcript", "text": ...}         what STT heard
  - {"type": "token", "text": ...}              streamed LLM text
  - {"type": "audio", "seq": n, "format": "wav", "data": <base64>}
  - {"type": "done"}                            turn finished
  - {"type": "error", "message": ...}

Blocking work (Whisper, Piper) runs in a thread so the event loop stays free
to receive a barge-in mid-response.
"""
from __future__ import annotations

import asyncio
import base64
import json
import logging

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from app.config import settings
from app.llm import ChatMessage, LLMClient
from app.pipeline import SentenceChunker
from app.stt import decode_pcm16_to_array, get_stt
from app.tts import get_tts

log = logging.getLogger("resonance")
router = APIRouter()

_MAX_HISTORY_MSGS = 20  # keep context bounded for latency + memory


class VoiceSession:
    def __init__(self, ws: WebSocket) -> None:
        self.ws = ws
        self.llm = LLMClient()
        self.history: list[ChatMessage] = [
            {"role": "system", "content": settings.system_prompt}
        ]
        self.audio_buf = bytearray()
        self.sample_rate = 16000
        self.voice: str | None = None
        self.current_task: asyncio.Task | None = None

    async def run(self) -> None:
        await self.ws.accept()
        try:
            while True:
                msg = await self.ws.receive()
                if msg["type"] == "websocket.disconnect":
                    break
                if (data := msg.get("bytes")) is not None:
                    self.audio_buf.extend(data)
                elif (text := msg.get("text")) is not None:
                    await self._handle_control(text)
        except WebSocketDisconnect:
            pass
        finally:
            await self._cancel_current()

    async def _handle_control(self, text: str) -> None:
        try:
            data = json.loads(text)
        except json.JSONDecodeError:
            return
        kind = data.get("type")
        if kind == "config":
            self.sample_rate = int(data.get("sample_rate", self.sample_rate))
            if model := data.get("model"):
                self.llm = LLMClient(model=model)
            if voice := data.get("voice"):
                self.voice = voice
        elif kind == "barge_in":
            await self._cancel_current()
        elif kind == "end_utterance":
            await self._cancel_current()
            audio = bytes(self.audio_buf)
            self.audio_buf.clear()
            self.current_task = asyncio.create_task(self._process_turn(audio))

    async def _cancel_current(self) -> None:
        if self.current_task and not self.current_task.done():
            self.current_task.cancel()
            try:
                await self.current_task
            except (asyncio.CancelledError, Exception):  # noqa: BLE001
                pass
        self.current_task = None

    async def _send(self, payload: dict) -> None:
        await self.ws.send_text(json.dumps(payload))

    async def _process_turn(self, audio: bytes) -> None:
        try:
            arr = decode_pcm16_to_array(audio, self.sample_rate)
            transcript = await asyncio.to_thread(get_stt().transcribe, arr)
            transcript = transcript.strip()
            if not transcript:
                await self._send({"type": "done"})
                return
            await self._send({"type": "transcript", "text": transcript})

            self.history.append({"role": "user", "content": transcript})
            chunker = SentenceChunker()
            reply = ""
            seq = 0

            async for token in self.llm.stream(self._context()):
                reply += token
                await self._send({"type": "token", "text": token})
                for sentence in chunker.add(token):
                    seq += 1
                    await self._speak(sentence, seq)

            if tail := chunker.flush():
                seq += 1
                await self._speak(tail, seq)

            self.history.append({"role": "assistant", "content": reply})
            await self._send({"type": "done"})
        except asyncio.CancelledError:
            raise  # barge-in / disconnect; don't emit error
        except Exception as exc:  # noqa: BLE001
            log.exception("voice turn failed")
            await self._send({"type": "error", "message": str(exc)})

    async def _speak(self, sentence: str, seq: int) -> None:
        wav = await asyncio.to_thread(get_tts().synthesize_wav, sentence, self.voice)
        await self._send(
            {
                "type": "audio",
                "seq": seq,
                "format": "wav",
                "data": base64.b64encode(wav).decode("ascii"),
            }
        )

    def _context(self) -> list[ChatMessage]:
        if len(self.history) <= _MAX_HISTORY_MSGS:
            return self.history
        # keep the system prompt + the most recent turns
        return [self.history[0], *self.history[-(_MAX_HISTORY_MSGS - 1):]]


@router.websocket("/ws/voice")
async def ws_voice(ws: WebSocket) -> None:
    await VoiceSession(ws).run()
