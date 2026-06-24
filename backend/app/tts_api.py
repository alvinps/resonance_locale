"""Standalone TTS endpoint: text -> WAV audio.

Used by the frontend's "speak responses" path in text mode. The voice
WebSocket pipeline (milestone 4) streams PCM directly instead.
"""
from __future__ import annotations

from fastapi import APIRouter
from fastapi.responses import Response
from pydantic import BaseModel

from app.config import settings
from app.tts import get_tts

router = APIRouter()


class TTSRequest(BaseModel):
    text: str
    voice: str | None = None


@router.post("/tts")
async def tts(req: TTSRequest) -> Response:
    text = req.text.strip()
    if not text:
        return Response(status_code=204)
    wav = get_tts().synthesize_wav(text, req.voice)
    return Response(content=wav, media_type="audio/wav")


@router.get("/api/voices")
async def voices() -> dict:
    return {"voices": get_tts().list_voices(), "default": settings.tts_kokoro_voice}
