"""Lightweight entrypoint for the TalentMatchAI agentic prototype."""
import os
from dataclasses import dataclass
from typing import Any, Dict, List

from dotenv import load_dotenv

load_dotenv()


@dataclass
class CandidateProfile:
    name: str
    skills: List[str]
    experience_years: float
    preferences: Dict[str, Any]


class TalentMatchAgent:
    """Basic skeleton for matching candidate profiles to roles."""

    def __init__(self, api_key: str | None = None, model: str = "gpt-4o-mini"):
        self.api_key = api_key or os.getenv("OPENAI_API_KEY", "")
        self.model = model
        if not self.api_key:
            raise ValueError("Missing OPENAI_API_KEY for agent calls")

    def recommend(self, candidate: CandidateProfile, job_brief: str) -> str:
        """Return a stub recommendation; replace with model integration."""
        summary = f"{candidate.name} with {candidate.experience_years} years experience"
        skills = ", ".join(candidate.skills)
        pref = candidate.preferences.get("location", "unspecified location")
        return (
            f"Recommended: {summary}. Key skills: {skills}. "
            f"Prefers {pref}. Job brief: {job_brief[:120]}..."
        )


def main() -> None:
    """Manual smoke test for the agent skeleton."""
    agent = TalentMatchAgent(api_key=os.getenv("OPENAI_API_KEY", ""))
    example_candidate = CandidateProfile(
        name="Alex Doe",
        skills=["Python", "NLP", "Vector DBs"],
        experience_years=4,
        preferences={"location": "hybrid"},
    )
    print(agent.recommend(example_candidate, "Build candidate matching assistant"))


if __name__ == "__main__":
    main()
