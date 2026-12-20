import hmac
from fastapi import Header, HTTPException, status
from app.core.config import get_settings


def verify_internal_secret(x_internal_secret: str | None = Header(default=None)) -> None:
    settings = get_settings()
    if not x_internal_secret or not hmac.compare_digest(
        x_internal_secret, settings.ai_service_internal_secret
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Unauthorized internal service request.",
        )
