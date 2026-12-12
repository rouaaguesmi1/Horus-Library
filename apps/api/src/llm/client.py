"""
Optional LLM access for narrative synthesis.

Configured through DEFAULT_LLM_PROVIDER:
  - "openrouter": needs OPENROUTER_API_KEY; uses OPENROUTER_MODEL
  - "ollama":     needs a local Ollama at OLLAMA_BASE_URL; uses OLLAMA_MODEL
  - anything else ("local", "none"): disabled

Every call returns None on any failure, so callers always keep a deterministic fallback
and the platform runs fully offline.
"""
import time
from typing import Optional

import httpx

from ..core.config import settings

_OLLAMA_RETRY_AFTER = 300.0  # seconds to wait before re-probing an unreachable Ollama
_ollama_down_since: Optional[float] = None


def provider_name() -> Optional[str]:
    provider = (settings.DEFAULT_LLM_PROVIDER or "").lower()
    if provider == "openrouter" and settings.OPENROUTER_API_KEY:
        return "openrouter"
    if provider == "ollama":
        return "ollama"
    return None


def is_enabled() -> bool:
    return provider_name() is not None


async def complete(system: str, prompt: str, max_tokens: int = 700) -> Optional[str]:
    global _ollama_down_since
    provider = provider_name()
    if provider is None:
        return None

    try:
        async with httpx.AsyncClient(timeout=settings.LLM_TIMEOUT_SECONDS) as client:
            if provider == "openrouter":
                resp = await client.post(
                    "https://openrouter.ai/api/v1/chat/completions",
                    headers={"Authorization": f"Bearer {settings.OPENROUTER_API_KEY}", "X-Title": "Horus Library"},
                    json={
                        "model": settings.OPENROUTER_MODEL,
                        "max_tokens": max_tokens,
                        "temperature": 0.3,
                        "messages": [{"role": "system", "content": system}, {"role": "user", "content": prompt}],
                    },
                )
                resp.raise_for_status()
                return resp.json()["choices"][0]["message"]["content"].strip() or None

            if _ollama_down_since and time.monotonic() - _ollama_down_since < _OLLAMA_RETRY_AFTER:
                return None
            resp = await client.post(
                f"{settings.OLLAMA_BASE_URL.rstrip('/')}/api/chat",
                json={
                    "model": settings.OLLAMA_MODEL,
                    "stream": False,
                    "options": {"temperature": 0.3, "num_predict": max_tokens},
                    "messages": [{"role": "system", "content": system}, {"role": "user", "content": prompt}],
                },
            )
            resp.raise_for_status()
            _ollama_down_since = None
            return resp.json()["message"]["content"].strip() or None
    except httpx.ConnectError:
        if provider == "ollama":
            _ollama_down_since = time.monotonic()
        print(f"[LLM] {provider} is unreachable; using deterministic synthesis.")
    except Exception as e:
        print(f"[LLM] {provider} call failed ({e}); using deterministic synthesis.")
    return None
