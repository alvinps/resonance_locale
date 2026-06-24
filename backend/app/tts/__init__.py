"""TTS engine factory — selects the configured engine with a graceful
fallback chain (kokoro -> piper -> macOS say), cached as a singleton."""
from __future__ import annotations

import logging
from functools import lru_cache

from app.config import settings
from app.tts.base import AudioFormat, TTSEngine

log = logging.getLogger("resonance")


def _make_kokoro() -> TTSEngine:
    from app.tts.kokoro_tts import KokoroTTS

    return KokoroTTS(
        settings.tts_kokoro_dir,
        settings.tts_kokoro_model,
        settings.tts_kokoro_voices,
        settings.tts_kokoro_voice,
        settings.tts_kokoro_speed,
        settings.tts_kokoro_lang,
    )


def _make_piper() -> TTSEngine:
    from app.tts.piper_tts import PiperTTS

    return PiperTTS(settings.tts_voice, settings.tts_models_dir)


def _make_say() -> TTSEngine:
    from app.tts.say_tts import MacSayTTS

    return MacSayTTS(settings.tts_say_voice)


@lru_cache(maxsize=1)
def get_tts() -> TTSEngine:
    if settings.tts_engine == "say":
        return _make_say()

    # Build the preferred chain, then fall back on any load failure.
    chain = (
        [_make_kokoro, _make_piper, _make_say]
        if settings.tts_engine == "kokoro"
        else [_make_piper, _make_say]
    )
    for make in chain:
        try:
            return make()
        except Exception as exc:  # noqa: BLE001
            log.warning("TTS engine %s unavailable (%s); trying next.", make.__name__, exc)
    return _make_say()


__all__ = ["get_tts", "TTSEngine", "AudioFormat"]
