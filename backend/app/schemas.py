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


class HealthResponse(BaseModel):
    """Health endpoint response."""

    status: str
    environment: Optional[str] = None
