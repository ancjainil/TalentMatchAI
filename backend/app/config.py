"""Configuration for the TalentMatchAI backend."""
from functools import lru_cache
from typing import List

from pydantic import AnyHttpUrl, Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    model_config = SettingsConfigDict(env_file=".env", env_prefix="TALENTMATCH_", extra="ignore")

    api_prefix: str = "/api"
    project_name: str = "TalentMatchAI"
    environment: str = Field("dev", validation_alias="ENVIRONMENT")

    # LLM + embeddings
    openai_api_key: str
    llm_model: str = Field(default="gpt-4o-mini")
    embedding_model: str = Field(default="text-embedding-3-large")
    embedding_dimensions: int = Field(default=1536, ge=128, le=3072)

    # Supabase / Postgres pgvector
    supabase_url: AnyHttpUrl
    supabase_key: str
    supabase_table: str = Field(default="documents")
    supabase_schema: str = Field(default="public")

    # Retrieval parameters
    top_k: int = Field(default=6, ge=1, le=20)
    metadata_filter_keys: List[str] = Field(default_factory=lambda: ["role", "seniority", "location"])

    # Job sources (optional)
    adzuna_app_id: str | None = None
    adzuna_app_key: str | None = None
    adzuna_country: str = Field(default="us", description="Two-letter country code for Adzuna API")


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return a cached Settings instance."""
    return Settings()  # type: ignore[arg-type]
