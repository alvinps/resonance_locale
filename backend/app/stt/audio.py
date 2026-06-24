"""Audio decoding helpers — everything funnels to 16 kHz mono float32,
the format Whisper expects. ffmpeg handles arbitrary container/codec input
(WAV, WebM/Opus from the browser, etc.) and raw PCM16 from the voice pipeline.
"""
from __future__ import annotations

import subprocess

import numpy as np

WHISPER_SAMPLE_RATE = 16000


def _run_ffmpeg(args: list[str], data: bytes) -> bytes:
    proc = subprocess.run(
        ["ffmpeg", "-loglevel", "quiet", *args],
        input=data,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )
    if proc.returncode != 0:
        raise RuntimeError(f"ffmpeg failed: {proc.stderr.decode(errors='ignore')[:200]}")
    return proc.stdout


def _to_f32(raw_f32le: bytes) -> np.ndarray:
    return np.frombuffer(raw_f32le, dtype=np.float32).copy()


def decode_file_to_array(audio_bytes: bytes) -> np.ndarray:
    """Decode any audio container/codec to 16 kHz mono float32."""
    out = _run_ffmpeg(
        ["-i", "pipe:0", "-f", "f32le", "-ac", "1", "-ar", str(WHISPER_SAMPLE_RATE), "pipe:1"],
        audio_bytes,
    )
    return _to_f32(out)


def decode_pcm16_to_array(pcm16: bytes, sample_rate: int) -> np.ndarray:
    """Decode raw little-endian PCM16 (mono) at ``sample_rate`` to 16 kHz float32."""
    if sample_rate == WHISPER_SAMPLE_RATE:
        return np.frombuffer(pcm16, dtype=np.int16).astype(np.float32) / 32768.0
    out = _run_ffmpeg(
        ["-f", "s16le", "-ac", "1", "-ar", str(sample_rate), "-i", "pipe:0",
         "-f", "f32le", "-ac", "1", "-ar", str(WHISPER_SAMPLE_RATE), "pipe:1"],
        pcm16,
    )
    return _to_f32(out)
