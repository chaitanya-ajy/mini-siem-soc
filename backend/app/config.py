import logging
import os
import secrets
from dotenv import load_dotenv
from pathlib import Path
from pydantic import Field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
from typing import List

logger = logging.getLogger(__name__)

# Load .env file explicitly from the backend directory BEFORE creating Settings
Backend_DIR = Path(__file__).resolve().parent.parent
load_dotenv(Backend_DIR / ".env")

_INSECURE_JWT_PLACEHOLDERS = {
    "",
    "change-me",
    "change-me-in-production",
    "change-me-in-production-jwt-secret-key-min-length-32",
    "secret",
}
_EPHEMERAL_DEV_SECRET = secrets.token_urlsafe(48)


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=Backend_DIR / ".env",
        case_sensitive=True,
        extra="ignore",
    )

    # Environment
    environment: str = Field(default="development", alias="ENVIRONMENT")

    # Database
    database_url: str = Field(
        default="mysql+pymysql://siem:siem_password@localhost:3306/siemdb",
        alias="DATABASE_URL",
    )

    # JWT
    jwt_secret_key: str = Field(default="", alias="JWT_SECRET")
    jwt_algorithm: str = Field(default="HS256", alias="JWT_ALGORITHM")
    jwt_access_token_expires_minutes: int = Field(
        default=30, alias="JWT_ACCESS_TOKEN_EXPIRES_MINUTES"
    )
    jwt_refresh_token_expires_days: int = Field(
        default=7, alias="JWT_REFRESH_TOKEN_EXPIRES_DAYS"
    )

    # CORS
    cors_origins: str = Field(
        default="http://localhost:5173",
        alias="CORS_ORIGINS",
    )

    # Rate Limiting
    rate_limit_auth_per_minute: int = Field(default=10, alias="RATE_LIMIT_AUTH_PER_MINUTE")
    rate_limit_api_per_minute: int = Field(default=120, alias="RATE_LIMIT_API_PER_MINUTE")

    # Server
    host: str = Field(default="0.0.0.0", alias="HOST")
    port: int = Field(default=8000, alias="PORT")
    debug: bool = Field(default=False, alias="DEBUG")

    @model_validator(mode="after")
    def validate_security_settings(self) -> "Settings":
        is_prod = self.environment.lower() == "production" or os.getenv("VERCEL") == "1"
        secret = (self.jwt_secret_key or "").strip()
        if secret in _INSECURE_JWT_PLACEHOLDERS or len(secret) < 32:
            if is_prod:
                raise ValueError(
                    "JWT_SECRET must be set to a strong random value (at least 32 characters) in production."
                )
            logger.warning(
                "JWT_SECRET is unset or weak; using an ephemeral secret for development only."
            )
            self.jwt_secret_key = _EPHEMERAL_DEV_SECRET
        return self

    @property
    def cors_origins_list(self) -> List[str]:
        origins = [
            origin.strip().rstrip("/")
            for origin in (self.cors_origins or "").split(",")
            if origin.strip() and origin.strip() != "*"
        ]
        return origins or ["http://localhost:5173"]


settings = Settings()