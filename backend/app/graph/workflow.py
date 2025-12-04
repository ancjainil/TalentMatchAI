"""LangGraph workflow orchestrating resume + JD analysis."""
from __future__ import annotations

import math
import re
from dataclasses import dataclass
from difflib import SequenceMatcher
from typing import Sequence, TypedDict

from langchain_core.messages import HumanMessage
from langchain_core.prompts import ChatPromptTemplate
from langchain_openai import ChatOpenAI
from langgraph.graph import END, StateGraph

from ..schemas import Evidence, Insight
from ..services.rag import RAGService


def build_prompt() -> ChatPromptTemplate:
    """Prompt for fit summary and next steps."""
    return ChatPromptTemplate.from_messages(
        [
            (
                "system",
                (
                    "You are a career copilot for job applicants. Given a resume and job description, "
                    "produce a concise fit summary, 3-5 bullet insights (strengths and gaps), and "
                    "actionable next steps the applicant can take to improve fit or interview readiness. "
                    "Format your output as short bullet points (no numbering). "
                    "Do NOT include a numeric match score in your response—the application will add it. "
                    "Use the provided context from retrieval."
                ),
            ),
            (
                "human",
                (
                    "Resume:\n{resume}\n\nJob Description:\n{job}\n\nContext from knowledge base:\n{context}\n\n"
                    "Respond in a short readable format."
                ),
            ),
        ]
    )


def build_tailor_prompt() -> ChatPromptTemplate:
    """Prompt to generate tailored bullets and a short outreach/cover paragraph."""
    return ChatPromptTemplate.from_messages(
        [
            (
                "system",
                (
                    "You assist job applicants. Given their resume and a job description, "
                    "write 3 concise resume bullet suggestions tailored to the JD (do not fabricate details), "
                    "then a short outreach/cover letter paragraph. Keep bullets under 25 words each. "
                    "Respond in plain text as:\n"
                    "Bullets:\n"
                    "- bullet 1\n- bullet 2\n- bullet 3\n"
                    "Cover:\n"
                    "One short paragraph."
                ),
            ),
            (
                "human",
                "Resume:\n{resume}\n\nJob Description:\n{job}\n\nReturn bullets and cover text only.",
            ),
        ]
    )


class MatchState(TypedDict, total=False):
    """Graph state shared across nodes."""

    resume_text: str
    job_description: str
    context: list[str]
    llm_response: str
    summary: str
    insights: list[Insight]
    action_items: list[str]
    match_score: float
    evidence: list[Evidence]
    keyword_gaps: list[str]
    tailored_bullets: list[str]
    cover_letter: str
    sub_scores: dict[str, float]
    weights: dict[str, float]


@dataclass
class TalentMatchGraph:
    """Multi-step workflow using LangGraph."""

    rag_service: RAGService
    llm: ChatOpenAI

    def __post_init__(self) -> None:
        self.prompt = build_prompt()
        self.tailor_prompt = build_tailor_prompt()
        self.graph = self._build()

    @staticmethod
    def _cosine(a: Sequence[float], b: Sequence[float]) -> float:
        dot = sum(x * y for x, y in zip(a, b))
        na = math.sqrt(sum(x * x for x in a))
        nb = math.sqrt(sum(y * y for y in b))
        if na == 0 or nb == 0:
            return 0.0
        return dot / (na * nb)

    def _compute_match_score(self, resume_text: str, job_description: str, weights: dict[str, float]) -> tuple[float, dict[str, float]]:
        """Semantic score using embeddings + token overlap fallback, plus sub-scores."""
        if not resume_text.strip() or not job_description.strip():
            return 0.0, {}

        emb = getattr(self.rag_service.vector_store, "_embedding", None)
        if emb is not None:
            try:
                resume_vec = emb.embed_query(resume_text)
                jd_vec = emb.embed_query(job_description)
                cos = self._cosine(resume_vec, jd_vec)
                score = cos * 100
                base_score = max(1.0, min(100.0, round(score, 1)))
            except Exception:
                pass
        else:
            base_score = None

        seq_ratio = SequenceMatcher(None, resume_text, job_description).ratio()

        def _tokens(text: str) -> set[str]:
            return set(re.findall(r"\b\w+\b", text.lower()))

        resume_tokens = _tokens(resume_text)
        jd_tokens = _tokens(job_description)
        overlap = len(resume_tokens & jd_tokens) / max(1, len(jd_tokens))

        fallback_score = (seq_ratio * 0.5 + overlap * 0.5) * 100
        base_score = base_score if base_score is not None else fallback_score

        # Sub-score heuristics by category
        categories = {
            "core_skills": {"python", "sql", "java", "c++", "javascript"},
            "frameworks": {"pytorch", "tensorflow", "scikit-learn", "transformers", "langchain", "langgraph"},
            "cloud": {"aws", "azure", "gcp", "sagemaker", "lambda", "ec2", "app services"},
            "agents_rag": {"rag", "retrieval", "vector", "pgvector", "agent", "agentic", "langgraph", "langchain"},
            "experience": {"internship", "junior", "1", "2", "3", "years"},
        }

        resume_tokens_lower = " ".join(_tokens(resume_text))
        sub_scores: dict[str, float] = {}
        for cat, kws in categories.items():
            hits = sum(1 for kw in kws if kw in resume_tokens_lower)
            sub_scores[cat] = max(1.0, min(100.0, round((hits / max(1, len(kws))) * 100, 1)))

        # Apply custom weights if provided (normalize)
        default_weights = {"core_skills": 0.2, "frameworks": 0.2, "cloud": 0.2, "agents_rag": 0.2, "experience": 0.2}
        combined_weights = {**default_weights, **{k: v for k, v in weights.items() if k in default_weights}}
        total_w = sum(combined_weights.values()) or 1.0
        normalized = {k: v / total_w for k, v in combined_weights.items()}

        weighted_sub = sum(sub_scores.get(k, 0) * normalized.get(k, 0) for k in default_weights.keys())
        final_score = max(1.0, min(100.0, round(base_score * 0.4 + weighted_sub * 0.6, 1)))
        return final_score, sub_scores

    @staticmethod
    def _keyword_gaps(resume_text: str, job_description: str, top_n: int = 8) -> list[str]:
        """Extract missing keywords from JD that are absent in the resume."""

        def _tokens(text: str) -> list[str]:
            return re.findall(r"\b[A-Za-z][A-Za-z0-9+\-]{2,}\b", text.lower())

        jd_tokens = _tokens(job_description)
        resume_tokens = set(_tokens(resume_text))
        freq: dict[str, int] = {}
        for tok in jd_tokens:
            if tok not in resume_tokens:
                freq[tok] = freq.get(tok, 0) + 1
        sorted_missing = sorted(freq.items(), key=lambda kv: kv[1], reverse=True)
        return [kw for kw, _ in sorted_missing[:top_n]]

    async def _generate_tailored(self, resume_text: str, job_description: str) -> tuple[list[str], str]:
        """Generate tailored bullets and a short cover/outreach paragraph."""
        messages = self.tailor_prompt.format_messages(resume=resume_text, job=job_description)
        llm_result = await self.llm.ainvoke(messages if isinstance(messages, list) else [HumanMessage(content=messages)])
        text = llm_result.content if hasattr(llm_result, "content") else str(llm_result)
        bullets: list[str] = []
        cover = ""
        lines = [ln.strip() for ln in text.splitlines() if ln.strip()]
        in_bullets = False
        in_cover = False
        for line in lines:
            lower = line.lower()
            if lower.startswith("bullets"):
                in_bullets = True
                in_cover = False
                continue
            if lower.startswith("cover"):
                in_cover = True
                in_bullets = False
                continue
            if in_bullets and (line.startswith("-") or line.startswith("•")):
                bullets.append(line.lstrip("-• ").strip())
            elif in_cover:
                cover = cover + " " + line if cover else line
        if not bullets:
            bullets = ["Tailor your bullets to highlight the most relevant projects for this JD."]
        cover = cover.strip() or "Hi team, I'm excited about this role and how my background aligns. Let's talk."
        return bullets[:3], cover

    @staticmethod
    def _clean_lines(text: str) -> list[str]:
        """Strip markdown bullets/bold and return clean lines."""
        lines: list[str] = []
        for raw in text.splitlines():
            cleaned = re.sub(r"[`*_]+", "", raw).strip()
            cleaned = cleaned.lstrip("-• ").strip()
            if cleaned:
                lines.append(cleaned)
        return lines

    def _structured_summary(self, match_score: float, raw_summary: str) -> str:
        """Build a consistent summary with clear headings and bullets."""
        lines = self._clean_lines(raw_summary)
        sections = {"fit": [], "strengths": [], "gaps": [], "next": []}
        current = "fit"
        for line in lines:
            lower = line.lower()
            if "strength" in lower and len(line) < 40:
                current = "strengths"
                continue
            if ("gap" in lower or "weak" in lower) and len(line) < 40:
                current = "gaps"
                continue
            if "next step" in lower or "action" in lower:
                current = "next"
                continue
            sections[current].append(line)

        def _block(title: str, items: list[str], fallback: str) -> list[str]:
            if not items:
                items = [fallback]
            return [title, *[f"- {item}" for item in items]]

        summary_lines = [
            f"Match score: {match_score}/100",
            *_block("Fit summary:", sections["fit"], "No fit summary provided."),
            *_block("Key strengths:", sections["strengths"], "No strengths extracted."),
            *_block("Gaps:", sections["gaps"], "No gaps extracted."),
            *_block("Next steps:", sections["next"], "No next steps provided."),
        ]
        return "\n".join(summary_lines)

    def _build(self):
        graph = StateGraph(MatchState)
        graph.add_node("retrieve", self._retrieve_context)
        graph.add_node("synthesize", self._synthesize)

        graph.add_edge("retrieve", "synthesize")
        graph.add_edge("synthesize", END)

        graph.set_entry_point("retrieve")
        return graph.compile()

    async def _retrieve_context(self, state: MatchState) -> MatchState:
        query = f"{state['resume_text']}\n\n{state['job_description']}"
        docs = await self.rag_service.search(query=query)
        snippets = [doc.page_content for doc in docs]
        evidence = [
            Evidence(source=str(doc.metadata.get("source", "supabase")), snippet=doc.page_content[:280])
            for doc in docs
        ]
        return {**state, "context": snippets, "evidence": evidence}

    async def _synthesize(self, state: MatchState) -> MatchState:
        context = "\n---\n".join(state.get("context", []))
        messages = self.prompt.format_messages(
            resume=state["resume_text"],
            job=state["job_description"],
            context=context,
        )
        llm_result = await self.llm.ainvoke(messages if isinstance(messages, list) else [HumanMessage(content=messages)])
        text = llm_result.content if hasattr(llm_result, "content") else str(llm_result)

        insights = [
            Insight(title="Fit assessment", detail=text.split("\n")[0][:200]),
        ]
        action_items = [
            "Tailor your resume to highlight the most relevant skills and projects for this JD",
            "Prepare 2-3 talking points that address gaps or missing keywords",
        ]
        match_score, sub_scores = self._compute_match_score(
            state["resume_text"], state["job_description"], state.get("weights", {})
        )
        summary_body = text.strip() or "No summary generated."
        summary = self._structured_summary(match_score, summary_body)
        keyword_gaps = self._keyword_gaps(state["resume_text"], state["job_description"])
        tailored_bullets, cover_letter = await self._generate_tailored(
            state["resume_text"], state["job_description"]
        )

        return {
            **state,
            "llm_response": text,
            "summary": summary,
            "insights": insights,
            "action_items": action_items,
            "match_score": match_score,
            "keyword_gaps": keyword_gaps,
            "tailored_bullets": tailored_bullets,
            "cover_letter": cover_letter,
            "sub_scores": sub_scores,
        }

    async def run(self, resume_text: str, job_description: str, weights: dict[str, float] | None = None):
        """Execute the graph end-to-end."""
        initial_state: MatchState = {
            "resume_text": resume_text,
            "job_description": job_description,
            "context": [],
            "insights": [],
            "action_items": [],
            "match_score": 0.0,
            "evidence": [],
            "keyword_gaps": [],
            "tailored_bullets": [],
            "cover_letter": "",
            "sub_scores": {},
            "weights": weights or {},
        }
        result = await self.graph.ainvoke(initial_state)
        return {
            "summary": result["summary"],
            "match_score": result["match_score"],
            "insights": result["insights"],
            "action_items": result["action_items"],
            "evidence": result.get("evidence", []),
            "keyword_gaps": result.get("keyword_gaps", []),
            "tailored_bullets": result.get("tailored_bullets", []),
            "cover_letter": result.get("cover_letter", ""),
            "sub_scores": result.get("sub_scores", {}),
        }
