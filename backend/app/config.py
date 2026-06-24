"""Environment-driven settings for the Resonance backend.

All components select their implementation/model via these settings so swapping
Ollama <-> LM Studio, or one model for another, is a config change only.
"""
from __future__ import annotations

from pydantic_settings import BaseSettings, SettingsConfigDict

# Built-in presets for known OpenAI-compatible local LLM servers. Pick one with
# LLM_PROVIDER in your .env; or set LLM_PROVIDER=custom and LLM_BASE_URL.
LLM_PRESETS: dict[str, str] = {
    "ollama": "http://localhost:11434/v1",
    "lmstudio": "http://localhost:1234/v1",
}


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # --- LLM provider (OpenAI-compatible local servers) ---
    # Swap providers with a single line in .env:  LLM_PROVIDER=lmstudio
    #   ollama   -> http://localhost:11434/v1
    #   lmstudio -> http://localhost:1234/v1
    #   custom   -> set LLM_BASE_URL explicitly
    llm_provider: str = "ollama"
    llm_base_url: str = ""  # explicit override; empty => derived from provider
    llm_model: str = "gemma4"
    llm_api_key: str = "local"  # placeholder; local servers ignore the value
    # Keep the model resident between requests (Ollama-only hint).
    llm_keep_alive: str = "10m"
    llm_temperature: float = 0.7
    request_timeout_s: float = 120.0

    @property
    def resolved_llm_base_url(self) -> str:
        """Effective base URL: explicit override wins, else the provider preset."""
        if self.llm_base_url:
            return self.llm_base_url
        return LLM_PRESETS.get(self.llm_provider, LLM_PRESETS["ollama"])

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
