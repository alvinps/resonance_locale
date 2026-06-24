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

    # --- STT (faster-whisper) ---
    stt_model: str = "small.en"  # base.en for lower latency, small.en for accuracy
    stt_device: str = "cpu"  # CTranslate2 on Apple Silicon runs on CPU (int8)
    stt_compute_type: str = "int8"
    stt_beam_size: int = 1  # greedy = lowest latency; raise for accuracy

    # --- TTS ---
    # "kokoro" (default, most natural), "piper" (faster, lighter), or "say"
    # (macOS built-in, zero model download). Falls back kokoro -> piper -> say.
    tts_engine: str = "kokoro"

    # Kokoro-82M (natural voice)
    tts_kokoro_dir: str = "models/kokoro"
    tts_kokoro_model: str = "kokoro-v1.0.onnx"
    tts_kokoro_voices: str = "voices-v1.0.bin"
    tts_kokoro_voice: str = "af_heart"
    tts_kokoro_speed: float = 1.0
    tts_kokoro_lang: str = "en-us"

    # Piper (fallback engine)
    tts_voice: str = "en_US-amy-medium"
    tts_models_dir: str = "models/piper"  # holds <voice>.onnx + .onnx.json

    tts_say_voice: str = "Samantha"  # used only when tts_engine == "say"

    # --- Server ---
    host: str = "127.0.0.1"
    port: int = 8000
    cors_origins: list[str] = ["http://localhost:5173", "http://127.0.0.1:5173"]


settings = Settings()
