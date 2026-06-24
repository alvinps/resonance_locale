"""Kokoro-82M TTS engine (via onnxruntime) — natural, human-like voice.

Heavier than Piper (~310MB model, ~1.8s/sentence on the M4) but far less
robotic. Synthesis is per-sentence, matching the voice pipeline's chunking.
"""
from __future__ import annotations

from pathlib import Path
from typing import Iterator

import numpy as np

from app.tts.base import AudioFormat, TTSEngine

_SAMPLE_RATE = 24000


class KokoroTTS(TTSEngine):
    def __init__(
        self,
        models_dir: str,
        model_file: str,
        voices_file: str,
        voice: str,
        speed: float,
        lang: str,
    ):
        model = Path(models_dir) / model_file
        voices = Path(models_dir) / voices_file
        if not model.exists() or not voices.exists():
            raise FileNotFoundError(
                f"Kokoro files missing in {models_dir}/ "
                f"({model_file}, {voices_file}). Run scripts/download_kokoro.sh."
            )
        from kokoro_onnx import Kokoro

        self._k = Kokoro(str(model), str(voices))
        self._voice = voice
        self._speed = speed
        self._lang = lang
        self._format = AudioFormat(sample_rate=_SAMPLE_RATE, channels=1, sample_width=2)

    @property
    def audio_format(self) -> AudioFormat:
        return self._format

    def stream(self, text: str, voice: str | None = None) -> Iterator[bytes]:
        samples, _sr = self._k.create(
            text, voice=voice or self._voice, speed=self._speed, lang=self._lang
        )
        pcm = (np.clip(samples, -1.0, 1.0) * 32767.0).astype("<i2")
        yield pcm.tobytes()

    def list_voices(self) -> list[str]:
        return sorted(self._k.get_voices())
