"""Streaming sentence chunker.

Accumulates LLM token deltas and emits complete sentences as soon as a
boundary is seen, so TTS can start speaking sentence 1 while the LLM is still
generating sentence 2. A max-length guard flushes very long runs without
punctuation so audio never stalls waiting for a period.
"""
from __future__ import annotations

import re

# A sentence ends at . ! ? (optionally followed by closing quotes/brackets),
# then whitespace. We keep the terminator with the sentence.
_BOUNDARY = re.compile(r'.+?[.!?]+["\')\]]*(?=\s)', re.DOTALL)
_MAX_CHARS = 220  # force a flush at a word boundary beyond this


class SentenceChunker:
    def __init__(self) -> None:
        self._buf = ""

    def add(self, text: str) -> list[str]:
        """Feed a token; return any newly completed sentences."""
        self._buf += text
        out: list[str] = []

        # Emit every complete sentence currently in the buffer.
        while True:
            m = _BOUNDARY.match(self._buf)
            if not m:
                break
            sentence = m.group(0).strip()
            self._buf = self._buf[m.end():].lstrip()
            if sentence:
                out.append(sentence)

        # Guard: if the buffer grew too long without a terminator, flush at the
        # last whitespace to bound time-to-audio.
        if len(self._buf) >= _MAX_CHARS:
            cut = self._buf.rfind(" ", 0, _MAX_CHARS)
            if cut > 0:
                out.append(self._buf[:cut].strip())
                self._buf = self._buf[cut:].lstrip()

        return out

    def flush(self) -> str:
        """Return whatever remains (the final, possibly unterminated, sentence)."""
        tail = self._buf.strip()
        self._buf = ""
        return tail
