from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import get_settings
from app.api.routes import router as internal_router

settings = get_settings()

app = FastAPI(
    title="MedOnly AI Service",
    description="OpenRouter-powered healthcare navigation, safety, and bill intelligence service.",
    version="2.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)


@app.get("/health")
async def health() -> dict:
    return {
        "success": True,
        "message": "MedOnly AI Service is running",
        "service": "ai-service",
        "providers": {
            "llm": {
                "provider": settings.effective_provider,
                "model": settings.effective_model if settings.llm_configured else None,
                "fallbackModel": settings.effective_fallback_model or None,
                "configured": settings.llm_configured,
                "streamingSupported": settings.effective_provider in (
                    "openrouter",
                    "openai",
                    "openai_compatible",
                ),
            },
            "ocr": {
                "provider": settings.ocr_provider,
                "configured": settings.ocr_configured,
            },
        },
    }


app.include_router(internal_router)
