from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(".env", "../../.env"),
        extra="ignore",
        populate_by_name=True,
    )

    ai_service_name: str = "medonly-ai-service"
    ai_service_env: str = "development"
    ai_service_host: str = "0.0.0.0"
    ai_service_port: int = 8000
    ai_service_cors_origins: str = "http://localhost:5001"
    ai_service_internal_secret: str = "dev-only-ai-internal-secret-change-in-env"

    # Primary OpenRouter configuration
    openrouter_api_key: str = ""
    openrouter_model: str = "google/gemini-2.0-flash-001"
    openrouter_fallback_model: str = "openai/gpt-4o-mini"
    openrouter_base_url: str = "https://openrouter.ai/api/v1"
    openrouter_timeout: float = 60.0
    openrouter_site_url: str = "http://localhost:5173"
    openrouter_app_name: str = "MedOnly AI Healthcare Guide"

    # Legacy/override LLM provider (openrouter | openai | openai_compatible | gemini | none)
    llm_provider: str = "openrouter"
    llm_api_key: str = ""
    llm_model: str = ""
    llm_base_url: str = ""
    llm_timeout_seconds: float = 60.0

    # OCR provider (tesseract | google_document_ai | aws_textract | azure_doc_intel | none)
    ocr_provider: str = "none"
    ocr_api_key: str = ""
    ocr_endpoint: str = ""
    ocr_timeout_seconds: float = 30.0

    @property
    def cors_origins_list(self) -> list[str]:
        return [o.strip() for o in self.ai_service_cors_origins.split(",") if o.strip()]

    @property
    def effective_provider(self) -> str:
        provider = (self.llm_provider or "none").strip().lower()
        if provider == "none":
            return "none"
        if self.openrouter_api_key.strip() or provider == "openrouter":
            return "openrouter"
        return provider

    @property
    def effective_api_key(self) -> str:
        if self.effective_provider == "openrouter":
            return (self.openrouter_api_key or self.llm_api_key).strip()
        return self.llm_api_key.strip()

    @property
    def effective_model(self) -> str:
        if self.effective_provider == "openrouter":
            return (self.openrouter_model or self.llm_model or "google/gemini-2.0-flash-001").strip()
        return self.llm_model.strip()

    @property
    def effective_fallback_model(self) -> str:
        if self.effective_provider == "openrouter":
            return (self.openrouter_fallback_model or "").strip()
        return ""

    @property
    def effective_base_url(self) -> str:
        if self.effective_provider == "openrouter":
            return (self.openrouter_base_url or "https://openrouter.ai/api/v1").rstrip("/")
        return (self.llm_base_url or "https://api.openai.com/v1").rstrip("/")

    @property
    def effective_timeout(self) -> float:
        if self.effective_provider == "openrouter":
            return float(self.openrouter_timeout or self.llm_timeout_seconds or 60.0)
        return float(self.llm_timeout_seconds or 60.0)

    @property
    def llm_configured(self) -> bool:
        return self.effective_provider != "none" and bool(self.effective_api_key)

    @property
    def ocr_configured(self) -> bool:
        provider = self.ocr_provider.lower()
        if provider == "none":
            return False
        if provider == "tesseract":
            return True
        return bool(self.ocr_api_key.strip())


@lru_cache
def get_settings() -> Settings:
    return Settings()
