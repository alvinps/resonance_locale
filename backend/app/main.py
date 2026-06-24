"""Resonance backend — FastAPI app entrypoint.

Milestone 1: health, model listing, and streaming text chat against a local
OpenAI-compatible LLM (Ollama / LM Studio). STT, TTS, and the voice WebSocket
land in subsequent milestones.
"""
from __future__ import annotations

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.chat import router as chat_router
from app.config import settings
from app.llm import LLMClient
from app.stt_api import router as stt_router
from app.tts_api import router as tts_router
from app.ws_voice import router as voice_router

app = FastAPI(title="Resonance", version="0.1.0")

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
        "llm_model": settings.llm_model,
    }


@app.get("/api/models")
async def models() -> dict:
    try:
        return {"models": await LLMClient().list_models()}
    except Exception as exc:
        return {"models": [], "error": str(exc)}
