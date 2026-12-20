import json
from pathlib import Path
from typing import Any, AsyncIterator
import httpx
from fastapi import HTTPException, status
from app.core.config import get_settings

PROMPT_PATH = Path(__file__).resolve().parent.parent / "prompts" / "healthcare_assistant.txt"


def load_system_prompt() -> str:
    if PROMPT_PATH.exists():
        return PROMPT_PATH.read_text(encoding="utf-8").strip()
    return (
        "You are MedOnly AI, a healthcare navigation and patient guidance assistant. "
        "Guide patients transparently; never diagnose diseases, prescribe medicines, "
        "make final decisions, or delay emergency care (India: 112 / 108)."
    )


def _openrouter_headers(api_key: str, site_url: str, app_name: str) -> dict[str, str]:
    return {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
        "HTTP-Referer": site_url,
        "X-Title": app_name,
    }


def _map_upstream_error(resp: httpx.Response, provider: str) -> HTTPException:
    code = resp.status_code
    if code == 401 or code == 403:
        return HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=(
                f"{provider} rejected the configured API key. "
                "Verify OPENROUTER_API_KEY in apps/ai-service environment variables."
            ),
        )
    if code == 429:
        return HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"{provider} rate limit reached. Please wait a moment and try again.",
        )
    if code == 404 or code == 400:
        return HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"{provider} model request failed (HTTP {code}). Check OPENROUTER_MODEL configuration.",
        )
    return HTTPException(
        status_code=status.HTTP_502_BAD_GATEWAY,
        detail=f"Failed to obtain a valid response from {provider} (HTTP {code}).",
    )


def _build_candidate_models(settings: Any) -> list[str]:
    models = [settings.effective_model]
    fb = settings.effective_fallback_model
    if fb and fb != settings.effective_model:
        models.append(fb)
    return models


async def generate_llm_response(
    messages: list[dict[str, str]],
    extra_system_context: str = "",
) -> dict[str, Any]:
    """Call configured LLM (OpenRouter primary) and return {content, model, usage}."""
    settings = get_settings()
    if not settings.llm_configured:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "AI LLM provider is not configured on this server. "
                "Set OPENROUTER_API_KEY (and optionally OPENROUTER_MODEL) in the server environment."
            ),
        )

    system_prompt = load_system_prompt()
    if extra_system_context:
        system_prompt = f"{system_prompt}\n\n{extra_system_context}"

    provider = settings.effective_provider
    api_key = settings.effective_api_key
    timeout = httpx.Timeout(settings.effective_timeout)

    if provider in ("openrouter", "openai", "openai_compatible"):
        base_url = settings.effective_base_url
        headers = (
            _openrouter_headers(api_key, settings.openrouter_site_url, settings.openrouter_app_name)
            if provider == "openrouter"
            else {"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"}
        )
        candidate_models = (
            _build_candidate_models(settings)
            if provider == "openrouter"
            else [settings.effective_model or "gpt-4o-mini"]
        )
        last_error: HTTPException | None = None

        async with httpx.AsyncClient(timeout=timeout) as client:
            for model in candidate_models:
                payload = {
                    "model": model,
                    "messages": [{"role": "system", "content": system_prompt}, *messages],
                    "temperature": 0.3,
                    "max_tokens": 1200,
                }
                try:
                    resp = await client.post(
                        f"{base_url}/chat/completions",
                        headers=headers,
                        json=payload,
                    )
                except httpx.TimeoutException as exc:
                    last_error = HTTPException(
                        status_code=status.HTTP_504_GATEWAY_TIMEOUT,
                        detail="Configured AI provider timed out. Please try again.",
                    )
                    continue
                except httpx.RequestError:
                    last_error = HTTPException(
                        status_code=status.HTTP_502_BAD_GATEWAY,
                        detail="Network error while reaching the configured AI provider.",
                    )
                    continue

                if resp.status_code in (401, 403):
                    # Never retry invalid credentials against fallback models
                    raise _map_upstream_error(resp, provider.title())

                if resp.status_code >= 400:
                    last_error = _map_upstream_error(resp, provider.title())
                    # Retry fallback model on rate-limit, model-not-found, or 5xx
                    if resp.status_code in (404, 429, 500, 502, 503, 504):
                        continue
                    raise last_error

                try:
                    data = resp.json()
                    content = data["choices"][0]["message"]["content"].strip()
                    if not content:
                        raise ValueError("Empty completion")
                    return {
                        "content": content,
                        "model": data.get("model") or model,
                        "usage": data.get("usage") or {},
                    }
                except Exception as exc:
                    last_error = HTTPException(
                        status_code=status.HTTP_502_BAD_GATEWAY,
                        detail="Received an invalid response format from the AI provider.",
                    )
                    continue

        if last_error:
            raise last_error
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Failed to obtain a response from the configured AI provider.",
        )

    if provider == "gemini":
        model = settings.effective_model or "gemini-2.0-flash"
        base_url = (
            settings.llm_base_url or "https://generativelanguage.googleapis.com/v1beta"
        ).rstrip("/")
        contents = [
            {
                "role": "user" if m["role"] == "user" else "model",
                "parts": [{"text": m["content"]}],
            }
            for m in messages
        ]
        payload = {
            "system_instruction": {"parts": [{"text": system_prompt}]},
            "contents": contents,
            "generationConfig": {"temperature": 0.3},
        }
        try:
            async with httpx.AsyncClient(timeout=timeout) as client:
                resp = await client.post(
                    f"{base_url}/models/{model}:generateContent",
                    params={"key": api_key},
                    json=payload,
                )
                if resp.status_code >= 400:
                    raise _map_upstream_error(resp, "Gemini")
                data = resp.json()
                text = data["candidates"][0]["content"]["parts"][0]["text"].strip()
                return {"content": text, "model": model, "usage": {}}
        except HTTPException:
            raise
        except httpx.TimeoutException as exc:
            raise HTTPException(
                status_code=status.HTTP_504_GATEWAY_TIMEOUT,
                detail="Configured AI provider timed out. Please try again.",
            ) from exc
        except Exception as exc:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="Failed to obtain a valid response from Gemini.",
            ) from exc

    raise HTTPException(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        detail=f"Unsupported LLM provider: {provider}",
    )


async def stream_openrouter_response(
    messages: list[dict[str, str]],
    extra_system_context: str = "",
) -> AsyncIterator[dict[str, Any]]:
    """
    Yield events from OpenRouter streaming chat completions:
    - {"type": "token", "delta": "..."}
    - {"type": "done", "model": "...", "usage": {...}}
    - {"type": "error", "status": 503, "message": "..."}
    """
    settings = get_settings()
    if not settings.llm_configured:
        yield {
            "type": "error",
            "status": status.HTTP_503_SERVICE_UNAVAILABLE,
            "message": (
                "AI LLM provider is not configured on this server. "
                "Set OPENROUTER_API_KEY in the server environment."
            ),
        }
        return

    provider = settings.effective_provider
    if provider not in ("openrouter", "openai", "openai_compatible"):
        # Non-streaming fallback for Gemini
        try:
            result = await generate_llm_response(messages, extra_system_context)
            yield {"type": "token", "delta": result["content"]}
            yield {"type": "done", "model": result["model"], "usage": result.get("usage", {})}
        except HTTPException as exc:
            yield {"type": "error", "status": exc.status_code, "message": str(exc.detail)}
        return

    system_prompt = load_system_prompt()
    if extra_system_context:
        system_prompt = f"{system_prompt}\n\n{extra_system_context}"

    api_key = settings.effective_api_key
    base_url = settings.effective_base_url
    headers = (
        _openrouter_headers(api_key, settings.openrouter_site_url, settings.openrouter_app_name)
        if provider == "openrouter"
        else {"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"}
    )
    timeout = httpx.Timeout(settings.effective_timeout)
    candidate_models = (
        _build_candidate_models(settings)
        if provider == "openrouter"
        else [settings.effective_model or "gpt-4o-mini"]
    )

    last_err_status = status.HTTP_502_BAD_GATEWAY
    last_err_msg = "Failed to stream response from AI provider."

    async with httpx.AsyncClient(timeout=timeout) as client:
        for model in candidate_models:
            payload = {
                "model": model,
                "messages": [{"role": "system", "content": system_prompt}, *messages],
                "temperature": 0.3,
                "max_tokens": 1200,
                "stream": True,
            }
            emitted_any = False
            reported_model = model
            usage: dict[str, Any] = {}
            try:
                async with client.stream(
                    "POST",
                    f"{base_url}/chat/completions",
                    headers=headers,
                    json=payload,
                ) as resp:
                    if resp.status_code in (401, 403):
                        err = _map_upstream_error(resp, provider.title())
                        yield {"type": "error", "status": err.status_code, "message": str(err.detail)}
                        return
                    if resp.status_code >= 400:
                        err = _map_upstream_error(resp, provider.title())
                        last_err_status = err.status_code
                        last_err_msg = str(err.detail)
                        if resp.status_code in (404, 429, 500, 502, 503, 504):
                            continue
                        yield {"type": "error", "status": last_err_status, "message": last_err_msg}
                        return

                    async for raw_line in resp.aiter_lines():
                        if not raw_line or not raw_line.startswith("data:"):
                            continue
                        data_str = raw_line[5:].strip()
                        if data_str == "[DONE]":
                            break
                        try:
                            chunk = json.loads(data_str)
                        except json.JSONDecodeError:
                            continue
                        if chunk.get("model"):
                            reported_model = chunk["model"]
                        if chunk.get("usage"):
                            usage = chunk["usage"]
                        choices = chunk.get("choices") or []
                        if choices:
                            delta = (choices[0].get("delta") or {}).get("content")
                            if delta:
                                emitted_any = True
                                yield {"type": "token", "delta": delta}

                if emitted_any:
                    yield {"type": "done", "model": reported_model, "usage": usage}
                    return
                last_err_msg = "AI provider returned an empty stream."
            except httpx.TimeoutException:
                last_err_status = status.HTTP_504_GATEWAY_TIMEOUT
                last_err_msg = "Configured AI provider timed out. Please try again."
                if emitted_any:
                    yield {"type": "error", "status": last_err_status, "message": last_err_msg}
                    return
            except httpx.RequestError:
                last_err_status = status.HTTP_502_BAD_GATEWAY
                last_err_msg = "Network error while streaming from AI provider."
                if emitted_any:
                    yield {"type": "error", "status": last_err_status, "message": last_err_msg}
                    return

    yield {"type": "error", "status": last_err_status, "message": last_err_msg}
