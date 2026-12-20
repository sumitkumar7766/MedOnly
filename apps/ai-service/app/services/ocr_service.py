from fastapi import HTTPException, status
from app.core.config import get_settings


async def extract_document_text(file_bytes: bytes, content_type: str) -> dict:
    """
    Configurable OCR provider abstraction.
    Never fabricates extracted text. Returns 503 when no OCR provider is configured.
    """
    settings = get_settings()
    provider = settings.ocr_provider.lower()

    if not settings.ocr_configured:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "OCR provider is not configured on this server. "
                "Set OCR_PROVIDER (e.g., tesseract, google_document_ai, aws_textract, "
                "or azure_doc_intel) and required credentials to enable automated extraction."
            ),
        )

    if provider == "tesseract":
        try:
            import io
            from PIL import Image  # type: ignore
            import pytesseract  # type: ignore

            if content_type.startswith("image/"):
                image = Image.open(io.BytesIO(file_bytes))
                text = pytesseract.image_to_string(image)
                return {
                    "provider": "tesseract",
                    "pageCount": 1,
                    "pages": [{"pageNumber": 1, "text": text, "confidence": None}],
                }
            raise HTTPException(
                status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                detail="Local Tesseract adapter supports image files; use a cloud OCR provider for scanned PDFs.",
            )
        except HTTPException:
            raise
        except ImportError as exc:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Tesseract dependencies (pytesseract, pillow) are not installed.",
            ) from exc

    raise HTTPException(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        detail=(
            f"OCR adapter '{provider}' requires provider-specific SDK credentials "
            "and is not active in this environment."
        ),
    )
