"""Text chat endpoint: streams LLM tokens to the client via SSE."""
from __future__ import annotations

import json
from typing import AsyncIterator

from fastapi import APIRouter
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from app.config import settings
from app.llm import ChatMessage, LLMClient

router = APIRouter()


class ChatRequest(BaseModel):
    messages: list[ChatMessage]
    speak: bool = False  # handled client-side via /tts
    model: str | None = None  # override the default LLM for this request


def _with_system(messages: list[ChatMessage]) -> list[ChatMessage]:
    if messages and messages[0].get("role") == "system":
        return messages
    return [{"role": "system", "content": settings.system_prompt}, *messages]


async def _sse_stream(messages: list[ChatMessage], model: str | None) -> AsyncIterator[str]:
    client = LLMClient(model=model)
    try:
        async for token in client.stream(_with_system(messages)):
            yield f"data: {json.dumps({'token': token})}\n\n"
    except Exception as exc:  # surface failures to the UI instead of hanging
        yield f"data: {json.dumps({'error': str(exc)})}\n\n"
    finally:
        yield "data: [DONE]\n\n"


@router.post("/chat")
async def chat(req: ChatRequest) -> StreamingResponse:
    return StreamingResponse(
        _sse_stream(req.messages, req.model),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )
