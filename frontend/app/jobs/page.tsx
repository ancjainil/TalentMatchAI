"use client";

import { useState } from "react";
import Link from "next/link";
import clsx from "clsx";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:8000";

type JobItem = {
  title: string;
  company: string;
  location?: string | null;
  url: string;
  posted_at?: string | null;
  similarity?: number | null;
  snippet?: string | null;
};

type JobSearchResponse = {
  total_fetched: number;
  total_returned: number;
  jobs: JobItem[];
};

export default function JobsPage() {
  const [resume, setResume] = useState("");
  const [query, setQuery] = useState("engineer");
  const [days, setDays] = useState(1);
  const [limit, setLimit] = useState(50);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<JobSearchResponse | null>(null);

  const handleSearch = async () => {
    setLoading(true);
    setError(null);
    setData(null);
    try {
      const resp = await fetch(`${API_BASE}/api/jobs/search`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resume_text: resume, query, days, limit }),
      });
      if (!resp.ok) {
        throw new Error(`Request failed: ${resp.status}`);
      }
      const json: JobSearchResponse = await resp.json();
      setData(json);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const downloadCSV = () => {
    if (!data) return;
    const rows = [
      ["title", "company", "location", "posted_at", "similarity", "url"],
      ...data.jobs.map((j) => [
        j.title,
        j.company,
        j.location ?? "",
        j.posted_at ?? "",
        j.similarity?.toString() ?? "",
        j.url,
      ]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${(v || "").replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "jobs.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <main className="max-w-6xl mx-auto px-6 py-12 lg:py-16 space-y-10 lg:space-y-12">
      <div className="grid-overlay absolute inset-0 pointer-events-none" />
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <p className="text-sm uppercase tracking-[0.3em] text-ink-700 font-semibold">TalentMatchAI</p>
          <h1 className="text-3xl lg:text-4xl font-bold text-ink-900 font-display">Job finder</h1>
          <p className="text-sm text-ink-600">Fetch fresh roles (last 24h/7d/30d), rank by your resume, export links.</p>
        </div>
        <Link href="/" className="text-sm font-semibold text-accent-700 hover:text-accent-500">
          ← Back home
        </Link>
      </div>

      <section className="glass rounded-3xl p-6 space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 lg:gap-6">
          <div className="space-y-3 lg:col-span-2">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold text-ink-900">Resume</h2>
              <span className="text-xs text-ink-600">Required</span>
            </div>
            <textarea
              value={resume}
              onChange={(e) => setResume(e.target.value)}
              placeholder="Paste resume text"
              className="w-full h-48 resize-none rounded-2xl border border-ink-100 bg-white/70 px-4 py-3 text-ink-900 focus:outline-none focus:ring-2 focus:ring-accent-500"
            />
          </div>
          <div className="space-y-3">
            <div>
              <label className="text-xs text-ink-600">Search keywords</label>
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="mt-1 w-full rounded-2xl border border-ink-100 bg-white/70 px-3 py-2 text-sm text-ink-900 focus:outline-none focus:ring-2 focus:ring-accent-500"
                placeholder="e.g., ml engineer langchain"
              />
            </div>
            <div className="flex items-center gap-3 text-sm text-ink-700">
              <div className="flex-1">
                <label className="text-xs text-ink-600">Look-back window</label>
                <select
                  value={days}
                  onChange={(e) => setDays(Number(e.target.value))}
                  className="mt-1 w-full rounded-2xl border border-ink-100 bg-white/70 px-3 py-2 text-sm text-ink-900 focus:outline-none focus:ring-2 focus:ring-accent-500"
                >
                  <option value={1}>Last 24 hours</option>
                  <option value={3}>Last 3 days</option>
                  <option value={7}>Last 7 days</option>
                  <option value={30}>Last 30 days</option>
                </select>
              </div>
              <div className="flex-1">
                <label className="text-xs text-ink-600">Max jobs</label>
                <input
                  type="number"
                  min={10}
                  max={120}
                  value={limit}
                  onChange={(e) => setLimit(Number(e.target.value))}
                  className="mt-1 w-full rounded-2xl border border-ink-100 bg-white/70 px-3 py-2 text-sm text-ink-900 focus:outline-none focus:ring-2 focus:ring-accent-500"
                />
              </div>
            </div>
            <button
              type="button"
              onClick={handleSearch}
              disabled={loading || !resume}
              className={clsx(
                "w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-ink-900 text-white px-4 py-3 text-sm font-semibold transition",
                "shadow-card",
                (loading || !resume) && "opacity-60 cursor-not-allowed"
              )}
            >
              {loading ? "Fetching & ranking..." : "Fetch jobs"}
            </button>
            {error && <p className="text-sm text-red-600">{error}</p>}
          </div>
        </div>
      </section>

      {data && (
        <section className="glass rounded-3xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-ink-900">Results</p>
              <p className="text-xs text-ink-600">
                Showing {data.total_returned} of {data.total_fetched} fetched (sorted by similarity)
              </p>
            </div>
            <div className="flex gap-2 text-xs text-ink-700">
              <button
                type="button"
                onClick={downloadCSV}
                className="rounded-full border border-ink-100 px-3 py-1 hover:border-accent-500 transition"
              >
                Download CSV
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="rounded-full border border-ink-100 px-3 py-1 hover:border-accent-500 transition"
              >
                Print / Save PDF
              </button>
            </div>
          </div>
          <div className="space-y-3">
            {data.jobs.map((job, idx) => (
              <div
                key={`${job.url}-${idx}`}
                className="rounded-2xl border border-ink-100 bg-white/80 p-4 shadow-sm hover:shadow-card transition"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="space-y-1">
                    <p className="text-base font-semibold text-ink-900">{job.title}</p>
                    <p className="text-sm text-ink-700">
                      {job.company} • {job.location || "Remote"}
                    </p>
                    {job.posted_at && (
                      <p className="text-xs text-ink-500">Posted: {new Date(job.posted_at).toLocaleString()}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    <span className="rounded-full bg-ink-900 text-white px-3 py-1 font-semibold">
                      {job.similarity ? Math.round(job.similarity) : "-"}/100
                    </span>
                    <a
                      href={job.url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-accent-700 hover:text-accent-500 font-semibold"
                    >
                      View job
                    </a>
                  </div>
                </div>
                {job.snippet && (
                  <p className="mt-3 text-sm text-ink-700 line-clamp-3 whitespace-pre-line">{job.snippet}</p>
                )}
              </div>
            ))}
            {data.jobs.length === 0 && <p className="text-sm text-ink-600">No jobs found.</p>}
          </div>
        </section>
      )}
    </main>
  );
}
