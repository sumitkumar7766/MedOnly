from pathlib import Path
import httpx
from fastapi import HTTPException, status
from app.core.config import get_settings

PROMPT_PATH = Path(__file__).resolve().parent.parent / "prompts" / "healthcare_assistant.txt"


def load_system_prompt() -> str:
    if PROMPT_PATH.exists():
        return PROMPT_PATH.read_text(encoding="utf-8").strip()
    return (
        "You are MedOnly's Healthcare Navigation Assistant. "
        "Do not diagnose diseases, prescribe medicines, or delay emergency care."
    )


async def generate_llm_response(
    messages: list[dict[str, str]],
    extra_system_context: str = "",
) -> str:
    settings = get_settings()
    if not settings.llm_configured:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "AI LLM provider is not configured on this server. "
                "Set LLM_PROVIDER and LLM_API_KEY in apps/ai-service environment variables."
            ),
        )

    system_prompt = load_system_prompt()
    if extra_system_context:
        system_prompt = f"{system_prompt}\n\n{extra_system_context}"

    provider = settings.llm_provider.lower()
    timeout = httpx.Timeout(settings.llm_timeout_seconds)

    try:
        async with httpx.AsyncClient(timeout=timeout) as client:
            if provider in ("openai", "openai_compatible"):
                base_url = (settings.llm_base_url or "https://api.openai.com/v1").rstrip("/")
                model = settings.llm_model or "gpt-4o-mini"
                payload = {
                    "model": model,
                    "messages": [{"role": "system", "content": system_prompt}, *messages],
                    "temperature": 0.3,
                }
                resp = await client.post(
                    f"{base_url}/chat/completions",
                    headers={"Authorization": f"Bearer {settings.llm_api_key}"},
                    json=payload,
                )
                resp.raise_for_status()
                data = resp.json()
                return data["choices"][0]["message"]["content"].strip()

            if provider == "gemini":
                model = settings.llm_model or "gemini-2.0-flash"
                base_url = (
                    settings.llm_base_url
                    or "https://generativelanguage.googleapis.com/v1beta"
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
                resp = await client.post(
                    f"{base_url}/models/{model}:generateContent",
                    params={"key": settings.llm_api_key},
                    json=payload,
                )
                resp.raise_for_status()
                data = resp.json()
                return data["candidates"][0]["content"]["parts"][0]["text"].strip()

            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail=f"Unsupported LLM_PROVIDER: {settings.llm_provider}",
            )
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
            detail="Failed to obtain a valid response from the configured AI provider.",
        ) from exc
