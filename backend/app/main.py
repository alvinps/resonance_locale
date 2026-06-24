"""Resonance backend — FastAPI app entrypoint.

Milestone 1: health, model listing, and streaming text chat against a local
OpenAI-compatible LLM (Ollama / LM Studio). STT, TTS, and the voice WebSocket
land in subsequent milestones.
"""
from __future__ import annotations

import asyncio
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.chat import router as chat_router
from app.config import settings
from app.llm import LLMClient
from app.stt_api import router as stt_router
from app.tts_api import router as tts_router
from app.ws_voice import router as voice_router

logging.basicConfig(level=logging.INFO, format="%(levelname)s:     %(name)s: %(message)s")
log = logging.getLogger("resonance")


async def _warm_llm() -> None:
    """Load the model into memory in the background so the first real turn
    doesn't pay the cold-start cost (notably large for gemma4)."""
    try:
        async for _ in LLMClient().stream([{"role": "user", "content": "hi"}]):
            break  # first token means the model is resident
        log.info("LLM warm-up complete (%s)", settings.llm_model)
    except Exception as exc:  # noqa: BLE001
        log.warning("LLM warm-up skipped: %s", exc)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    task = asyncio.create_task(_warm_llm())
    yield
    task.cancel()


app = FastAPI(title="Resonance", version="0.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(chat_router)
app.include_router(tts_router)
app.include_router(stt_router)
app.include_router(voice_router)


def _stt_loaded() -> bool:
    from app.stt import get_stt

    return get_stt().loaded


@app.get("/health")
async def health() -> dict:
    llm_ok = await LLMClient().health()
    try:
        from app.tts import get_tts

        tts_status = type(get_tts()).__name__
    except Exception as exc:  # noqa: BLE001
        tts_status = f"error: {exc}"
    return {
        "status": "ok" if llm_ok else "degraded",
        "components": {
            "llm": "ok" if llm_ok else "unreachable",
            "stt": f"{settings.stt_model} ({'loaded' if _stt_loaded() else 'lazy'})",
            "tts": tts_status,
        },
        "llm_provider": settings.llm_provider,
        "llm_base_url": settings.resolved_llm_base_url,
        "llm_model": settings.llm_model,
    }


@app.get("/api/models")
async def models() -> dict:
    try:
        available = await LLMClient().list_models()
        # The configured default may not exist on the active provider (e.g.
        # after swapping to LM Studio) — fall back to the first model loaded.
        default = settings.llm_model if settings.llm_model in available else (
            available[0] if available else settings.llm_model
        )
        return {"models": available, "default": default, "provider": settings.llm_provider}
    except Exception as exc:
        return {"models": [], "default": settings.llm_model, "error": str(exc)}
