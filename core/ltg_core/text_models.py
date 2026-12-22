"""Chat completion routing shared by the game and Deckbuilder (no I/O)."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Dict, List, Optional


@dataclass(frozen=True)
class Provider:
    name: str
    url: str
    key_field: str

    def key(self, settings: Dict[str, Any]) -> str:
        value = settings.get(self.key_field)
        return value.strip() if isinstance(value, str) else ""

    def headers(self, api_key: str, title: str) -> Dict[str, str]:
        headers = {"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"}
        if self == OPENROUTER:
            headers.update({"HTTP-Referer": "https://ltg.local", "X-Title": title})
        return headers


OPENROUTER = Provider("OpenRouter", "https://openrouter.ai/api/v1/chat/completions", "api_key")
GOOGLE = Provider("Google", "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
                  "google_api_key")


@dataclass(frozen=True)
class TextModel:
    name: str
    provider: Provider
    temperature: Optional[float] = None  # let the provider choose by default


# IDs go on the wire verbatim. Keep the original default first and preserve
# the sampling settings of existing models.
TEXT_MODELS = {
    "google/gemini-3.8-flash": TextModel("Gemini 3.8 Flash", OPENROUTER, 0.9),
    "anthropic/claude-opus-5.6": TextModel("Claude Opus 5.6", OPENROUTER),
    "anthropic/claude-sonnet-5.6": TextModel("Claude Sonnet 5.6", OPENROUTER),
    "anthropic/claude-opus-5.5": TextModel("Claude Opus 5.5", OPENROUTER, 0.9),
    "anthropic/claude-fable-5.1": TextModel("Claude Fable 5.1", OPENROUTER, 0.9),
    "anthropic/claude-opus-5-fast": TextModel("Claude Opus 5 Fast", OPENROUTER, 0.9),
    "openai/gpt-6.3-astra": TextModel("GPT-6.3 Astra", OPENROUTER),
    "openai/gpt-6-sol": TextModel("GPT-6 Sol", OPENROUTER, 0.9),
    "openai/gpt-6-luna-pro": TextModel("GPT-6 Luna Pro", OPENROUTER, 0.9),
    "gemini-helium": TextModel("Gemini Helium", GOOGLE),
    "gemini-4-carbon": TextModel("Gemini 4 Carbon", GOOGLE),
    "gemini-4-neon": TextModel("Gemini 4 Neon", GOOGLE),
}


def provider_for(model: str) -> Provider:
    # Older Deckbuilder settings can contain a custom OpenRouter slug.
    return TEXT_MODELS[model].provider if model in TEXT_MODELS else OPENROUTER


def chat_payload(model: str, messages: List[Dict[str, Any]],
                 max_tokens: Optional[int]) -> Dict[str, Any]:
    payload: Dict[str, Any] = {
        "model": model,
        "messages": messages,
        "response_format": {"type": "json_object"},
    }
    spec = TEXT_MODELS.get(model)
    temperature = spec.temperature if spec else 0.9
    if temperature is not None:
        payload["temperature"] = temperature
    if max_tokens is not None:
        payload["max_tokens"] = max_tokens
    return payload
