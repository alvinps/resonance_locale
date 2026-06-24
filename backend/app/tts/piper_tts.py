"""Piper TTS engine — fast, local, CPU-friendly neural voice."""
from __future__ import annotations

from pathlib import Path
from typing import Iterator

from piper import PiperVoice

from app.tts.base import AudioFormat, TTSEngine


class PiperTTS(TTSEngine):
    def __init__(self, voice: str, models_dir: str):
        onnx = Path(models_dir) / f"{voice}.onnx"
        if not onnx.exists():
            raise FileNotFoundError(
                f"Piper voice not found: {onnx}. Download <voice>.onnx and "
                f"<voice>.onnx.json into {models_dir}/ (see README)."
            )
        self._voice = PiperVoice.load(str(onnx))
        self._format = AudioFormat(
            sample_rate=self._voice.config.sample_rate, channels=1, sample_width=2
        )

    @property
    def audio_format(self) -> AudioFormat:
        return self._format

    def stream(self, text: str, voice: str | None = None) -> Iterator[bytes]:
        # Piper has one voice per loaded model; the override is ignored.
        for chunk in self._voice.synthesize(text):
            yield chunk.audio_int16_bytes
