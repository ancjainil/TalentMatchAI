"""FastAPI application for TalentMatchAI."""
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import get_settings
from .routes import router as api_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Lifecycle context for startup/shutdown hooks."""
    # Placeholder for future warm-ups (e.g., embedding cache)
    yield
    # Clean-up hooks go here


def create_app() -> FastAPI:
    """Instantiate the FastAPI app with middleware and routes."""
    settings = get_settings()
    app = FastAPI(
        title=settings.project_name,
        version="0.1.0",
        description="FastAPI backend using LangChain, LangGraph, and Supabase pgvector",
        lifespan=lifespan,
    )

    # Allow local dev + simple deployments; tighten for production
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.include_router(api_router, prefix=settings.api_prefix)
    return app


app = create_app()

