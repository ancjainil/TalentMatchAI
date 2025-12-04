"""Quick helper to ingest sample documents into Supabase pgvector.

Usage:
    python -m backend.scripts.ingest_example

Prereqs:
- `.env` configured (see .env.example)
- Supabase `documents` table + `match_documents` RPC created
"""
from __future__ import annotations

import asyncio
import os

from dotenv import load_dotenv
from langchain_community.vectorstores import SupabaseVectorStore
from langchain_openai import OpenAIEmbeddings
from supabase import create_client

load_dotenv()


async def main() -> None:
    openai_api_key = os.environ["TALENTMATCH_OPENAI_API_KEY"]
    supabase_url = os.environ["TALENTMATCH_SUPABASE_URL"]
    supabase_key = os.environ["TALENTMATCH_SUPABASE_KEY"]
    table = os.getenv("TALENTMATCH_SUPABASE_TABLE", "documents")

    client = create_client(supabase_url, supabase_key)
    embedding_model = os.getenv("TALENTMATCH_EMBEDDING_MODEL", "text-embedding-3-large")
    embedding_dimensions = int(os.getenv("TALENTMATCH_EMBEDDING_DIMENSIONS", "1536"))
    embeddings = OpenAIEmbeddings(
        model=embedding_model,
        dimensions=embedding_dimensions,
        openai_api_key=openai_api_key,
    )
    store = SupabaseVectorStore(
        client=client,
        table_name=table,
        embedding=embeddings,
        query_name="match_documents",
    )

    docs = [
        {
            "page_content": "Building and shipping LangChain + FastAPI backends with pgvector retrieval and multi-agent orchestration.",
            "metadata": {"role": "ml_engineer", "seniority": "senior", "source": "sample:ml"},
        },
        {
            "page_content": "Designing recruiter workflows using Supabase, Next.js frontends, and OpenAI models for JD/resume matching.",
            "metadata": {"role": "recruiter_tools", "seniority": "mid", "source": "sample:recruiter"},
        },
    ]

    # SupabaseVectorStore handles embedding and upsert.
    await asyncio.to_thread(store.add_texts, [d["page_content"] for d in docs], [d["metadata"] for d in docs])
    print(f"Ingested {len(docs)} documents into table '{table}'.")


if __name__ == "__main__":
    asyncio.run(main())
