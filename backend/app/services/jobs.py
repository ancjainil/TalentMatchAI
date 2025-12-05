"""Job fetching and ranking utilities."""
from __future__ import annotations

import json
import math
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone
from typing import List, Tuple

from langchain_openai import OpenAIEmbeddings

from ..config import Settings
from ..schemas import JobItem


USER_AGENT = "TalentMatchAI/1.0"


def _http_get_json(url: str) -> dict | list:
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=10) as resp:  # noqa: S310
        data = resp.read().decode("utf-8", errors="ignore")
    try:
        return json.loads(data)
    except Exception:
        return {}


def _fetch_remotive(query: str, limit: int) -> List[dict]:
    url = f"https://remotive.com/api/remote-jobs?search={urllib.parse.quote(query)}"
    data = _http_get_json(url)
    jobs = data.get("jobs", []) if isinstance(data, dict) else []
    return jobs[:limit]


def _fetch_remoteok(query: str, limit: int) -> List[dict]:
    url = "https://remoteok.com/api"
    data = _http_get_json(url)
    if not isinstance(data, list) or len(data) == 0:
        return []
    posts = data[1:]
    results = []
    terms = [t for t in query.lower().split() if t]
    for post in posts:
        title = (post.get("position") or post.get("title") or "").lower()
        if terms and not any(term in title for term in terms):
            continue
        results.append(post)
        if len(results) >= limit:
            break
    return results


def _fetch_greenhouse(limit: int) -> List[dict]:
    url = "https://boards-api.greenhouse.io/v1/boards/remote/jobs"
    data = _http_get_json(url)
    if not isinstance(data, dict):
        return []
    return data.get("jobs", [])[:limit]


def _fetch_lever(limit: int) -> List[dict]:
    url = "https://api.lever.co/v0/postings/remote?mode=json"
    data = _http_get_json(url)
    if not isinstance(data, list):
        return []
    return data[:limit]


def _fetch_adzuna(settings: Settings, query: str, days: int, limit: int) -> List[dict]:
    if not settings.adzuna_app_id or not settings.adzuna_app_key:
        return []
    # Adzuna supports max_days_old and paging; we grab first page
    params = {
        "app_id": settings.adzuna_app_id,
        "app_key": settings.adzuna_app_key,
        "results_per_page": str(limit),
        "what": query or "engineer",
        "max_days_old": str(days),
        "content-type": "application/json",
    }
    qs = urllib.parse.urlencode(params)
    country = settings.adzuna_country or "us"
    url = f"https://api.adzuna.com/v1/api/jobs/{country}/search/1?{qs}"
    data = _http_get_json(url)
    if not isinstance(data, dict):
        return []
    return data.get("results", [])[:limit]


def _parse_dt(value: str | None) -> datetime | None:
    if not value:
        return None
    try:
        return datetime.fromisoformat(value.replace("Z", "+00:00"))
    except Exception:
        return None


def fetch_jobs(query: str, days: int, limit: int, settings: Settings | None = None) -> List[JobItem]:
    """Fetch jobs from multiple sources and filter by recency."""
    all_jobs: List[JobItem] = []
    cutoff = datetime.now(timezone.utc) - timedelta(days=days)

    # Adzuna (if configured)
    if settings:
        try:
            raw = _fetch_adzuna(settings, query, days, limit)
            for job in raw:
                posted = job.get("created") or job.get("created_at")
                posted_dt = _parse_dt(posted)
                if posted_dt and posted_dt < cutoff:
                    continue
                all_jobs.append(
                    JobItem(
                        title=job.get("title", "Untitled"),
                        company=job.get("company", {}).get("display_name", "Adzuna") if isinstance(job.get("company"), dict) else job.get("company", "Adzuna"),
                        location=(job.get("location") or {}).get("display_name", "Remote") if isinstance(job.get("location"), dict) else job.get("location", "Remote"),
                        url=job.get("redirect_url", ""),
                        posted_at=posted_dt.isoformat() if posted_dt else posted,
                        snippet=(job.get("description") or "").strip()[:500],
                    )
                )
        except Exception:
            pass

    # Remotive
    try:
        raw = _fetch_remotive(query or "engineer", limit=limit)
        for job in raw:
            posted = job.get("publication_date") or job.get("created_at")
            posted_dt = _parse_dt(posted)
            if posted_dt and posted_dt < cutoff:
                continue
            all_jobs.append(
                JobItem(
                    title=job.get("title", "Untitled"),
                    company=job.get("company_name", "Unknown"),
                    location=job.get("candidate_required_location") or "Remote",
                    url=job.get("url", ""),
                    posted_at=posted_dt.isoformat() if posted_dt else posted,
                    snippet=(job.get("description") or "").strip()[:500],
                )
            )
    except Exception:
        pass

    # RemoteOK
    try:
        raw = _fetch_remoteok(query or "engineer", limit=limit)
        for job in raw:
            posted = job.get("date") or job.get("created_at")
            posted_dt = _parse_dt(posted)
            if posted_dt and posted_dt < cutoff:
                continue
            all_jobs.append(
                JobItem(
                    title=job.get("position") or job.get("title") or "Untitled",
                    company=job.get("company") or "Unknown",
                    location=job.get("location") or "Remote",
                    url=job.get("url", ""),
                    posted_at=posted_dt.isoformat() if posted_dt else posted,
                    snippet=(job.get("description") or "").strip()[:500],
                )
            )
    except Exception:
        pass

    # Greenhouse (sample public board)
    try:
        raw = _fetch_greenhouse(limit=limit)
        for job in raw:
            posted = job.get("updated_at") or job.get("created_at")
            posted_dt = _parse_dt(posted)
            if posted_dt and posted_dt < cutoff:
                continue
            all_jobs.append(
                JobItem(
                    title=job.get("title", "Untitled"),
                    company=(job.get("company") or {}).get("name", "Greenhouse") if isinstance(job.get("company"), dict) else "Greenhouse",
                    location=(job.get("location") or {}).get("name") if isinstance(job.get("location"), dict) else job.get("location", "Remote"),
                    url=job.get("absolute_url", ""),
                    posted_at=posted_dt.isoformat() if posted_dt else posted,
                    snippet=(job.get("content") or "").strip()[:500],
                )
            )
    except Exception:
        pass

    # Lever (sample board)
    try:
        raw = _fetch_lever(limit=limit)
        for job in raw:
            posted = job.get("createdAt")
            posted_dt = None
            if posted:
                try:
                    posted_dt = datetime.fromtimestamp(posted / 1000, tz=timezone.utc)
                except Exception:
                    posted_dt = None
            if posted_dt and posted_dt < cutoff:
                continue
            all_jobs.append(
                JobItem(
                    title=job.get("text", "Untitled"),
                    company=job.get("company", "Lever"),
                    location=job.get("categories", {}).get("location", "Remote") if isinstance(job.get("categories"), dict) else "Remote",
                    url=job.get("hostedUrl", ""),
                    posted_at=posted_dt.isoformat() if posted_dt else (job.get("createdAt") and str(job.get("createdAt"))),
                    snippet=(job.get("descriptionPlain") or job.get("description") or "").strip()[:500],
                )
            )
    except Exception:
        pass

    # Deduplicate by URL
    seen = set()
    deduped: List[JobItem] = []
    for job in all_jobs:
        if job.url in seen:
            continue
        seen.add(job.url)
        deduped.append(job)

    return deduped[:limit]


def _cosine(a: List[float], b: List[float]) -> float:
    dot = sum(x * y for x, y in zip(a, b))
    na = math.sqrt(sum(x * x for x in a))
    nb = math.sqrt(sum(y * y for y in b))
    if na == 0 or nb == 0:
        return 0.0
    return dot / (na * nb)


def rank_jobs(resume_text: str, jobs: List[JobItem], settings: Settings) -> List[JobItem]:
    """Embed resume and job snippets, return jobs with similarity scores."""
    if not jobs or not resume_text.strip():
        return jobs

    try:
        embeddings = OpenAIEmbeddings(
            model=settings.embedding_model,
            dimensions=settings.embedding_dimensions,
            openai_api_key=settings.openai_api_key,
        )
        resume_vec = embeddings.embed_query(resume_text)
        job_texts = [f"{job.title}\n{job.company}\n{job.snippet or ''}" for job in jobs]
        job_vecs = embeddings.embed_documents(job_texts)
    except Exception:
        return jobs

    ranked: List[Tuple[float, JobItem]] = []
    for job, vec in zip(jobs, job_vecs):
        sim = _cosine(resume_vec, vec) * 100
        job.similarity = round(sim, 1)
        ranked.append((sim, job))

    ranked.sort(key=lambda x: x[0], reverse=True)
    return [job for _, job in ranked]
