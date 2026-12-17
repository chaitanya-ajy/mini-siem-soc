"""Server-only configuration. Never put secrets in VITE_* variables."""
from urllib.parse import urlsplit
from pathlib import Path
from pydantic import Field, field_validator, model_validator, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy.engine import make_url

class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore", hide_input_in_errors=True)
    database_url: SecretStr
    environment: str = "production"
    cors_origins: str = ""
    session_minutes: int = Field(30, ge=5, le=120)
    db_ssl_ca: Path | None = None
    # Dedicated local Docker network exception; hosted databases should use verified TLS.
    db_private_network: bool = False
    rate_limit_per_minute: int = Field(120, ge=10, le=1000)
    login_limit_per_minute: int = Field(10, ge=1, le=30)

    @field_validator("environment")
    @classmethod
    def valid_environment(cls, value: str) -> str:
        if value not in {"production", "development", "test"}:
            raise ValueError("Invalid environment")
        return value

    @field_validator("cors_origins")
    @classmethod
    def valid_origins(cls, value: str) -> str:
        origins = [x.strip() for x in value.split(",") if x.strip()]
        for origin in origins:
            parts = urlsplit(origin)
            if (parts.scheme not in {"http", "https"} or not parts.hostname or
                parts.path or parts.query or parts.fragment or parts.username or parts.password or
                "*" in origin or origin != f"{parts.scheme}://{parts.netloc}"):
                raise ValueError("CORS must contain exact origins, not URLs, paths or wildcards")
            try:
                _ = parts.port
            except ValueError:
                raise ValueError("Invalid CORS port") from None
        return ",".join(origins)

    @model_validator(mode="after")
    def check_database(self):
        try:
            url = make_url(self.database_url.get_secret_value())
        except Exception:
            raise ValueError("Invalid DATABASE_URL") from None
        if url.drivername in {"sqlite", "sqlite+aiosqlite"}:
            if self.environment == "production":
                raise ValueError("SQLite is allowed only for local development or tests")
        elif url.drivername in {"mysql", "mysql+pymysql", "mysql+aiomysql"}:
            if not url.username or url.username.lower() == "root" or not url.password or len(url.password) < 16 or not url.database or not url.host:
                raise ValueError("Use a dedicated database user, database and strong password")
            if url.query:
                raise ValueError("Use explicit DB settings, not URL query options")
            if self.environment == "production" and not (self.db_ssl_ca or self.db_private_network):
                raise ValueError("Production database requires verified TLS or explicit private-network deployment")
        else:
            raise ValueError("Unsupported database driver")
        if self.environment == "production" and any(not o.startswith("https://") for o in self.allowed_origins):
            raise ValueError("Production CORS origins must use HTTPS")
        return self

    @property
    def allowed_origins(self) -> list[str]:
        return [x for x in self.cors_origins.split(",") if x]

settings = Settings()
