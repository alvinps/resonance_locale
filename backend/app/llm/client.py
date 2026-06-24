"""LLM client for an OpenAI-compatible local server (Ollama / LM Studio).

Exposes a single streaming primitive, ``stream()``, that yields response text
deltas as they arrive. The orchestrator (text chat now, voice pipeline later)
depends only on this interface.
"""
from __future__ import annotations

import json
from typing import AsyncIterator

import httpx
from typing_extensions import TypedDict  # pydantic requires this on py<3.12

from app.config import settings


class ChatMessage(TypedDict):
    role: str  # "system" | "user" | "assistant"
    content: str


class LLMClient:
    def __init__(
        self,
        base_url: str | None = None,
        model: str | None = None,
        api_key: str | None = None,
    ) -> None:
        self.base_url = (base_url or settings.resolved_llm_base_url).rstrip("/")
        self.model = model or settings.llm_model
        self.api_key = api_key or settings.llm_api_key

    async def stream(
        self, messages: list[ChatMessage]
    ) -> AsyncIterator[str]:
        """Yield content deltas from a streaming chat completion."""
        payload: dict = {
            "model": self.model,
            "messages": messages,
            "stream": True,
            "temperature": settings.llm_temperature,
        }
        # keep_alive is an Ollama-only field; some servers reject unknown keys.
        if settings.llm_provider == "ollama":
            payload["keep_alive"] = settings.llm_keep_alive
        headers = {"Authorization": f"Bearer {self.api_key}"}

        async with httpx.AsyncClient(timeout=settings.request_timeout_s) as client:
            async with client.stream(
                "POST",
                f"{self.base_url}/chat/completions",
                json=payload,
                headers=headers,
            ) as resp:
                resp.raise_for_status()
                async for line in resp.aiter_lines():
                    delta = _parse_sse_delta(line)
                    if delta:
                        yield delta

    async def list_models(self) -> list[str]:
        headers = {"Authorization": f"Bearer {self.api_key}"}
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(f"{self.base_url}/models", headers=headers)
            resp.raise_for_status()
            data = resp.json().get("data", [])
            return [m["id"] for m in data]

    async def health(self) -> bool:
        try:
            await self.list_models()
            return True
        except Exception:
            return False


def _parse_sse_delta(line: str) -> str | None:
    """Extract the content delta from one OpenAI-style streaming SSE line."""
    if not line or not line.startswith("data:"):
        return None
    data = line[len("data:") :].strip()
    if not data or data == "[DONE]":
        return None
    try:
        chunk = json.loads(data)
        return chunk["choices"][0]["delta"].get("content")
    except (json.JSONDecodeError, KeyError, IndexError):
        return None
