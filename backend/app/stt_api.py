"""STT test endpoint: upload an audio file -> transcript.

The voice WebSocket pipeline (milestone 4) feeds raw PCM directly; this
endpoint exists to verify transcription independently.
"""
from __future__ import annotations

from fastapi import APIRouter, UploadFile

from app.stt import decode_file_to_array, get_stt

router = APIRouter()


@router.post("/transcribe")
async def transcribe(file: UploadFile) -> dict:
    audio_bytes = await file.read()
    audio = decode_file_to_array(audio_bytes)
    text = get_stt().transcribe(audio)
    return {"text": text, "samples": int(audio.size)}
