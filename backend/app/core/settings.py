from pydantic_settings import BaseSettings, SettingsConfigDict
from pathlib import Path
import os

_ENV_FILE = Path(__file__).parent.parent.parent / ".env"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(_ENV_FILE),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "ai-smart-agriculture"
    environment: str = "dev"
    api_v1_prefix: str = "/api/v1"
    cors_origins: str = (
        "http://localhost:5173,http://127.0.0.1:5173,"
        "https://kisancore-ai.vercel.app,https://kisancore-ai-copy.onrender.com,"
        "capacitor://localhost,https://localhost,http://localhost,*"
    )
    groq_api_key: str = ""
    openweather_api_key: str = ""
    twilio_account_sid: str = ""
    twilio_auth_token: str = ""
    twilio_whatsapp_from: str = ""
    secret_key: str = "dev-secret-key-change-in-production"
    
    database_url: str = "sqlite:///./kisancore.db"

    @property
    def sqlalchemy_database_url(self) -> str:
        url = self.database_url
        if url.startswith("postgres://"):
            url = url.replace("postgres://", "postgresql://", 1)
        return url


def get_openweather_api_key() -> str:
    """Resolve OpenWeather key from .env / process environment (Render, ngrok, local)."""
    return (settings.openweather_api_key or os.getenv("OPENWEATHER_API_KEY", "")).strip()


settings = Settings()

