"""TTS engine factory — selects the configured engine, cached as a singleton."""
from __future__ import annotations

from functools import lru_cache

from app.config import settings
from app.tts.base import AudioFormat, TTSEngine


@lru_cache(maxsize=1)
def get_tts() -> TTSEngine:
    if settings.tts_engine == "say":
        from app.tts.say_tts import MacSayTTS

        return MacSayTTS(settings.tts_say_voice)

    # default: piper, with a graceful fallback to macOS `say`.
    try:
        from app.tts.piper_tts import PiperTTS

        return PiperTTS(settings.tts_voice, settings.tts_models_dir)
    except Exception as exc:  # noqa: BLE001 - any load failure -> fallback
        import logging

        logging.getLogger("resonance").warning(
            "Piper TTS unavailable (%s); falling back to macOS `say`.", exc
        )
        from app.tts.say_tts import MacSayTTS

        return MacSayTTS(settings.tts_say_voice)


__all__ = ["get_tts", "TTSEngine", "AudioFormat"]
