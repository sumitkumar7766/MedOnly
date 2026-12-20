from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=(".env", "../../.env"), extra="ignore")

    ai_service_name: str = "medonly-ai-service"
    ai_service_env: str = "development"
    ai_service_host: str = "0.0.0.0"
    ai_service_port: int = 8000
    ai_service_cors_origins: str = "http://localhost:5001"
    ai_service_internal_secret: str = "dev-only-ai-internal-secret-change-in-env"

    # LLM provider (openai | openai_compatible | gemini | none)
    llm_provider: str = "none"
    llm_api_key: str = ""
    llm_model: str = ""
    llm_base_url: str = ""
    llm_timeout_seconds: float = 20.0

    # OCR provider (tesseract | google_document_ai | aws_textract | azure_doc_intel | none)
    ocr_provider: str = "none"
    ocr_api_key: str = ""
    ocr_endpoint: str = ""
    ocr_timeout_seconds: float = 30.0

    @property
    def cors_origins_list(self) -> list[str]:
        return [o.strip() for o in self.ai_service_cors_origins.split(",") if o.strip()]

    @property
    def llm_configured(self) -> bool:
        return self.llm_provider.lower() != "none" and bool(self.llm_api_key.strip())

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
