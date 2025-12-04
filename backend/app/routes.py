"""API routes for TalentMatchAI."""
from fastapi import APIRouter, HTTPException

from .config import get_settings
from .graph.workflow import TalentMatchGraph
from .schemas import HealthResponse, MatchRequest, MatchResponse
from .services.rag import RAGService, get_vector_store, init_llm

settings = get_settings()
router = APIRouter()

# Lazy singletons
_graph: TalentMatchGraph | None = None


def get_graph() -> TalentMatchGraph:
    """Return a singleton graph instance."""
    global _graph
    if _graph is None:
        vector_store = get_vector_store(settings)
        rag = RAGService(vector_store=vector_store, top_k=settings.top_k)
        llm = init_llm(settings)
        _graph = TalentMatchGraph(rag_service=rag, llm=llm)
    return _graph


@router.get("/health", response_model=HealthResponse)
async def health() -> HealthResponse:
    """Simple health check."""
    return HealthResponse(status="ok", environment=settings.environment)


@router.post("/match", response_model=MatchResponse)
async def match_candidates(payload: MatchRequest) -> MatchResponse:
    """Analyze a resume and job description using the LangGraph pipeline."""
    try:
        graph = get_graph()
        result = await graph.run(
            resume_text=payload.resume_text,
            job_description=payload.job_description,
            weights=payload.weights or {},
        )
        return MatchResponse(**result)
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(status_code=500, detail=f"Pipeline failed: {exc}") from exc
