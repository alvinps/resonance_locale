"""STT engine factory — single cached WhisperSTT instance."""
from __future__ import annotations

from functools import lru_cache

from app.stt.audio import decode_file_to_array, decode_pcm16_to_array
from app.stt.whisper_stt import WhisperSTT


@lru_cache(maxsize=1)
def get_stt() -> WhisperSTT:
    return WhisperSTT()


__all__ = ["get_stt", "WhisperSTT", "decode_file_to_array", "decode_pcm16_to_array"]
