"""TTS engine interface and audio format.

The orchestrator depends only on ``TTSEngine``. Concrete engines (Piper, macOS
``say``) are selected via config so quality/latency can be tuned without
touching call sites. Engines stream raw little-endian PCM16 so the voice
pipeline (milestone 4) can forward audio incrementally; ``synthesize_wav``
wraps that into a standalone WAV for simple request/response use.
"""
from __future__ import annotations

import io
import wave
from abc import ABC, abstractmethod
from typing import Iterator


class AudioFormat:
    """PCM16 mono — the common format all engines emit."""

    def __init__(self, sample_rate: int, channels: int = 1, sample_width: int = 2):
        self.sample_rate = sample_rate
        self.channels = channels
        self.sample_width = sample_width


class TTSEngine(ABC):
    @property
    @abstractmethod
    def audio_format(self) -> AudioFormat: ...

    @abstractmethod
    def stream(self, text: str, voice: str | None = None) -> Iterator[bytes]:
        """Yield raw PCM16 audio chunks for ``text`` (optionally in ``voice``)."""

    def synthesize_wav(self, text: str, voice: str | None = None) -> bytes:
        """Synthesize ``text`` into a complete in-memory WAV file."""
        fmt = self.audio_format
        buf = io.BytesIO()
        with wave.open(buf, "wb") as wf:
            wf.setnchannels(fmt.channels)
            wf.setsampwidth(fmt.sample_width)
            wf.setframerate(fmt.sample_rate)
            for chunk in self.stream(text, voice):
                wf.writeframes(chunk)
        return buf.getvalue()

    def list_voices(self) -> list[str]:
        """Available voice names (empty if the engine has a single fixed voice)."""
        return []
