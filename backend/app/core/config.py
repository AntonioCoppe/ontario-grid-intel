"""Application configuration using Pydantic Settings."""

from functools import lru_cache
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    # Database
    database_url: str = "postgresql://ontario_admin:grid_secret_123@db:5432/ontario_grid_data"

    # Redis/Celery
    celery_broker_url: str = "redis://redis:6379/0"
    celery_result_backend: str = "redis://redis:6379/0"

    # External APIs
    openmeteo_api_url: str = "https://api.open-meteo.com/v1/forecast"
    ieso_reports_url: str = "http://reports.ieso.ca/public/"

    # Application
    app_name: str = "Ontario Grid Intelligence"
    debug: bool = True
    api_prefix: str = "/api/v1"

    # CORS
    cors_origins: list[str] = ["http://localhost:3000", "http://127.0.0.1:3000"]

    # Data ingestion intervals (in seconds)
    price_scrape_interval: int = 300  # 5 minutes
    load_scrape_interval: int = 300   # 5 minutes
    generation_scrape_interval: int = 3600  # 1 hour
    intertie_scrape_interval: int = 300  # 5 minutes

    # Peak prediction thresholds
    peak_threshold_percent: float = 0.95  # 95% of historical top 5
    critical_temp_celsius: float = 30.0

    class Config:
        env_file = ".env"
        extra = "ignore"


@lru_cache
def get_settings() -> Settings:
    """Get cached settings instance."""
    return Settings()


settings = get_settings()
