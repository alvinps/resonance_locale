"""macOS ``say`` TTS engine — zero-dependency fallback.

Uses the built-in `say` command piped through `ffmpeg` to produce PCM16 at a
fixed sample rate. Handy when Piper voices aren't available.
"""
from __future__ import annotations

import subprocess
from typing import Iterator

from app.tts.base import AudioFormat, TTSEngine

_SAMPLE_RATE = 22050


class MacSayTTS(TTSEngine):
    def __init__(self, voice: str = "Samantha"):
        self._voice = voice
        self._format = AudioFormat(sample_rate=_SAMPLE_RATE, channels=1, sample_width=2)

    @property
    def audio_format(self) -> AudioFormat:
        return self._format

    def stream(self, text: str, voice: str | None = None) -> Iterator[bytes]:
        # say -> AIFF on stdout, ffmpeg -> raw PCM16 on stdout.
        say = subprocess.Popen(
            ["say", "-v", self._voice, "-o", "-", "--data-format=LEI16@22050", text],
            stdout=subprocess.PIPE,
        )
        ff = subprocess.Popen(
            ["ffmpeg", "-loglevel", "quiet", "-i", "pipe:0",
             "-f", "s16le", "-ac", "1", "-ar", str(_SAMPLE_RATE), "pipe:1"],
            stdin=say.stdout,
            stdout=subprocess.PIPE,
        )
        if say.stdout:
            say.stdout.close()
        try:
            while True:
                data = ff.stdout.read(8192) if ff.stdout else b""
                if not data:
                    break
                yield data
        finally:
            ff.wait()
            say.wait()
