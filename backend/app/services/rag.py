"""Retrieval + generation helpers."""
import asyncio
from typing import Sequence

from langchain_community.vectorstores import SupabaseVectorStore
from langchain_core.documents import Document
from langchain_openai import ChatOpenAI, OpenAIEmbeddings
from supabase import Client, create_client

from ..config import Settings


def init_llm(settings: Settings) -> ChatOpenAI:
    """Create a chat model instance."""
    return ChatOpenAI(model=settings.llm_model, temperature=0.2, api_key=settings.openai_api_key)


def get_supabase_client(settings: Settings) -> Client:
    """Create a Supabase client for pgvector operations."""
    # Supabase client expects plain strings, while Pydantic returns AnyHttpUrl
    return create_client(str(settings.supabase_url), settings.supabase_key)


def get_vector_store(settings: Settings) -> SupabaseVectorStore:
    """Initialize Supabase pgvector-backed store."""
    embeddings = OpenAIEmbeddings(
        model=settings.embedding_model,
        dimensions=settings.embedding_dimensions,
        openai_api_key=settings.openai_api_key,
    )
    client = get_supabase_client(settings)
    return SupabaseVectorStore(
        client=client,
        table_name=settings.supabase_table,
        embedding=embeddings,
        query_name="match_documents",
    )


class RAGService:
    """Async helper around the Supabase vector store."""

    def __init__(self, vector_store: SupabaseVectorStore, top_k: int = 6):
        self.vector_store = vector_store
        self.top_k = top_k

    def _apply_limit(self, builder):
        """Handle both supabase-py v1 (params) and v2 (limit method) builders."""
        if hasattr(builder, "params"):
            builder.params = builder.params.set("limit", self.top_k)
            return builder
        if hasattr(builder, "limit"):
            return builder.limit(self.top_k)
        return builder

    def _search_sync(self, query: str) -> Sequence[Document]:
        """Compatibility wrapper around Supabase RPC for different client versions."""
        embedding = self.vector_store._embedding.embed_query(query)
        match_params = self.vector_store.match_args(embedding, None)

        builder = self.vector_store._client.rpc(self.vector_store.query_name, match_params)
        builder = self._apply_limit(builder)
        result = builder.execute()

        return [
            Document(
                metadata=search.get("metadata", {}),
                page_content=search.get("content", ""),
            )
            for search in result.data
            if search.get("content")
        ]

    async def search(self, query: str) -> Sequence[Document]:
        """Perform similarity search asynchronously."""
        return await asyncio.to_thread(self._search_sync, query)
