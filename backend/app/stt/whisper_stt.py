"""faster-whisper STT engine.

Lazily loads the model on first use (the model downloads from HuggingFace on
first run, then is cached). Accepts decoded 16 kHz mono float32 audio.
"""
from __future__ import annotations

import logging

import numpy as np

from app.config import settings

log = logging.getLogger("resonance")


class WhisperSTT:
    def __init__(self) -> None:
        self._model = None  # lazy

    def _ensure_model(self):
        if self._model is None:
            from faster_whisper import WhisperModel

            log.info("Loading Whisper model %s (%s)", settings.stt_model, settings.stt_compute_type)
            self._model = WhisperModel(
                settings.stt_model,
                device=settings.stt_device,
                compute_type=settings.stt_compute_type,
            )
        return self._model

    def transcribe(self, audio: np.ndarray) -> str:
        """Transcribe 16 kHz mono float32 audio to text."""
        if audio.size == 0:
            return ""
        model = self._ensure_model()
        segments, _info = model.transcribe(
            audio,
            beam_size=settings.stt_beam_size,
            vad_filter=True,  # drop leading/trailing silence
        )
        return " ".join(seg.text.strip() for seg in segments).strip()

    @property
    def loaded(self) -> bool:
        return self._model is not None
