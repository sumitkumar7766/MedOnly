from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import get_settings
from app.api.routes import router as internal_router

settings = get_settings()

app = FastAPI(
    title="MedOnly AI Service",
    description="Internal healthcare navigation, safety, and bill intelligence service.",
    version="1.0.0",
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
                "provider": settings.llm_provider,
                "configured": settings.llm_configured,
            },
            "ocr": {
                "provider": settings.ocr_provider,
                "configured": settings.ocr_configured,
            },
        },
    }


app.include_router(internal_router)
