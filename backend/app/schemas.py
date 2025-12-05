"""Pydantic models for request/response payloads."""
from typing import List, Optional

from pydantic import BaseModel, Field


class MatchRequest(BaseModel):
    """Request body for resume + job description analysis."""

    resume_text: str = Field(..., description="Raw resume text")
    job_description: str = Field(..., description="Job description text")
    weights: Optional[dict[str, float]] = Field(
        default=None,
        description="Optional weighting for sub-score categories (0-1). Keys: core_skills, frameworks, cloud, agents_rag, experience.",
    )


class Insight(BaseModel):
    """Structured insight from the multi-agent workflow."""

    title: str
    detail: str


class Evidence(BaseModel):
    """Citation for retrieved context."""

    source: str
    snippet: str


class MatchResponse(BaseModel):
    """Response payload returned by the graph."""

    summary: str
    match_score: float = Field(..., ge=0, le=100)
    sub_scores: dict[str, float] = Field(default_factory=dict)
    insights: List[Insight]
    action_items: List[str]
    evidence: List[Evidence] = Field(default_factory=list)
    keyword_gaps: List[str] = Field(default_factory=list)
    tailored_bullets: List[str] = Field(default_factory=list)
    cover_letter: str = Field(default="")


class JobItem(BaseModel):
    """Job listing details."""

    title: str
    company: str
    location: str | None = None
    url: str
    posted_at: str | None = None
    similarity: float | None = None
    snippet: str | None = None


class JobSearchRequest(BaseModel):
    """Request body for job search + ranking."""

    resume_text: str
    query: str = Field(default="", description="Optional free-text query/keywords")
    days: int = Field(default=1, ge=1, le=30, description="Look-back window in days")
    limit: int = Field(default=60, ge=1, le=200, description="Max jobs to return")


class JobSearchResponse(BaseModel):
    """Response with ranked jobs."""

    total_fetched: int
    total_returned: int
    jobs: List[JobItem]


class HealthResponse(BaseModel):
    """Health endpoint response."""

    status: str
    environment: Optional[str] = None
