"""Environment-driven settings for the Resonance backend.

All components select their implementation/model via these settings so swapping
Ollama <-> LM Studio, or one model for another, is a config change only.
"""
from __future__ import annotations

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # --- LLM (OpenAI-compatible endpoint) ---
    # Ollama:   http://localhost:11434/v1
    # LM Studio: http://localhost:1234/v1
    llm_base_url: str = "http://localhost:11434/v1"
    llm_model: str = "gemma4"
    llm_api_key: str = "ollama"  # placeholder; local servers ignore it
    # Keep the model resident between requests so there's no reload stall.
    llm_keep_alive: str = "10m"
    llm_temperature: float = 0.7
    request_timeout_s: float = 120.0

    system_prompt: str = (
        "You are Resonance, a helpful local voice assistant. "
        "Keep replies concise and conversational, suitable for being spoken aloud."
    )

    # --- Server ---
    host: str = "127.0.0.1"
    port: int = 8000
    cors_origins: list[str] = ["http://localhost:5173", "http://127.0.0.1:5173"]


settings = Settings()
