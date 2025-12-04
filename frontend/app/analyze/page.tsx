"use client";

import { useEffect, useState } from "react";
import { ArrowPathIcon, BoltIcon, DocumentMagnifyingGlassIcon } from "@heroicons/react/24/outline";
import { CheckCircleIcon } from "@heroicons/react/20/solid";
import clsx from "clsx";

type Insight = { title: string; detail: string };
type Evidence = { source: string; snippet: string };
type AnalysisResult = {
  summary: string;
  match_score: number;
  sub_scores: Record<string, number>;
  insights: Insight[];
  action_items: string[];
  evidence: Evidence[];
  keyword_gaps: string[];
  tailored_bullets: string[];
  cover_letter: string;
};

const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:8000";

export default function Page() {
  const [resume, setResume] = useState("");
  const [job, setJob] = useState("");
  const [jobTitle, setJobTitle] = useState("Custom JD");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const [weights, setWeights] = useState<Record<string, number>>({
    core_skills: 0.2,
    frameworks: 0.2,
    cloud: 0.2,
    agents_rag: 0.2,
    experience: 0.2,
  });
  const [savedJDs, setSavedJDs] = useState(
    [
      {
        title: "AI/ML Engineer - Agentic Systems",
        description:
          "Build agentic RAG systems with LangChain/LangGraph; multi-agent workflows; optimize retrieval pipelines; collaborate with data scientists; AWS preferred.",
      },
      {
        title: "Backend Engineer - RAG Platform",
        description:
          "Design FastAPI services, pgvector retrieval, embeddings pipelines, and evaluation harness for RAG workloads; deploy on Supabase/AWS.",
      },
      {
        title: "MLOps Engineer - LLM Apps",
        description:
          "Own CI/CD, observability, and data pipelines for LLM products; vector databases, feature stores; Python + cloud.",
      },
    ] as { title: string; description: string }[]
  );
  const [recentComparisons, setRecentComparisons] = useState<
    { title: string; score: number; timestamp: number }[]
  >([]);
  const [progress, setProgress] = useState<
    { version: number; score: number; sub_scores: Record<string, number>; label: string }[]
  >([]);
  const [versionCounter, setVersionCounter] = useState(1);

  // hydrate from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem("tm_saved_jds");
      const comps = localStorage.getItem("tm_recent_comparisons");
      const prog = localStorage.getItem("tm_progress");
      const wt = localStorage.getItem("tm_weights");
      const cur = localStorage.getItem("tm_current_jd");
      if (saved) setSavedJDs(JSON.parse(saved));
      if (comps) setRecentComparisons(JSON.parse(comps));
      if (prog) setProgress(JSON.parse(prog));
      if (wt) setWeights(JSON.parse(wt));
      if (cur) {
        const parsed = JSON.parse(cur);
        setJob(parsed.description || "");
        setJobTitle(parsed.title || "Custom JD");
      }
    } catch {
      /* ignore */
    }
  }, []);

  // persist to localStorage
  useEffect(() => {
    localStorage.setItem("tm_saved_jds", JSON.stringify(savedJDs));
  }, [savedJDs]);
  useEffect(() => {
    localStorage.setItem("tm_recent_comparisons", JSON.stringify(recentComparisons));
  }, [recentComparisons]);
  useEffect(() => {
    localStorage.setItem("tm_progress", JSON.stringify(progress));
  }, [progress]);
  useEffect(() => {
    localStorage.setItem("tm_weights", JSON.stringify(weights));
  }, [weights]);

  const handleAnalyze = async () => {
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const response = await fetch(`${API_BASE}/api/match`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resume_text: resume, job_description: job, weights }),
      });
      if (!response.ok) {
        throw new Error(`Request failed: ${response.status}`);
      }
      const data: AnalysisResult = await response.json();
      setResult(data);
      setProgress((prev) => [
        { version: versionCounter, score: Math.round(data.match_score), sub_scores: data.sub_scores, label: jobTitle },
        ...prev.slice(0, 7),
      ]);
      setVersionCounter((v) => v + 1);
      setRecentComparisons((prev) => [
        { title: jobTitle || "Custom JD", score: Math.round(data.match_score), timestamp: Date.now() },
        ...prev.slice(0, 3),
      ]);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const useSample = () => {
    const sampleJD =
      "We need an ML engineer to build an AI recruiter using FastAPI, LangGraph, Supabase pgvector, and strong prompt engineering.";
    setResume(
      [
        "Alex Doe",
        "Senior Machine Learning Engineer",
        "Skills: Python, LangChain, vector search, FastAPI, cloud",
        "Experience: led multi-agent evaluation platform, productionized RAG on pgvector",
      ].join("\n")
    );
    setJob(sampleJD);
    setJobTitle("Sample JD");
    localStorage.setItem("tm_current_jd", JSON.stringify({ title: "Sample JD", description: sampleJD }));
  };

  const loadSavedJD = (title: string, description: string) => {
    setJob(description);
    setJobTitle(title);
    localStorage.setItem("tm_current_jd", JSON.stringify({ title, description }));
  };

  const addSavedJD = () => {
    if (!job.trim()) return;
    const item = { title: jobTitle || "Saved JD", description: job };
    setSavedJDs((prev) => [item, ...prev].slice(0, 5));
    localStorage.setItem("tm_current_jd", JSON.stringify(item));
  };

  const handleWeightChange = (key: string, value: number) => {
    setWeights((prev) => ({ ...prev, [key]: value / 100 }));
  };

  const extractPdfText = async (file: File) => {
    const pdfjs = await import("pdfjs-dist");
    const worker = await import("pdfjs-dist/build/pdf.worker.min.mjs");
    const { getDocument, GlobalWorkerOptions } = pdfjs as any;
    GlobalWorkerOptions.workerSrc = worker;
    const data = await file.arrayBuffer();
    const pdf = await getDocument({ data }).promise;
    let text = "";
    const total = pdf.numPages;
    for (let i = 1; i <= total; i += 1) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      text += content.items.map((item: any) => item.str).join(" ") + "\n";
    }
    return text.trim();
  };

  const handleFileUpload = async (file: File) => {
    setUploadStatus("Extracting text...");
    try {
      let text = "";
      if (file.type === "application/pdf") {
        text = await extractPdfText(file);
      } else {
        text = await file.text();
      }
      if (!text.trim()) {
        throw new Error("Could not extract text from file");
      }
      setResume(text.trim());
      setUploadStatus(`Loaded from ${file.name}`);
    } catch (e) {
      setUploadStatus("Extraction failed. Please paste manually.");
    }
  };

  const copySummary = async () => {
    if (!result) return;
    await navigator.clipboard.writeText(result.summary);
    setUploadStatus("Summary copied");
    setTimeout(() => setUploadStatus(null), 1500);
  };

  const downloadReport = () => {
    if (!result) return;
    const report = [
      `Match score: ${Math.round(result.match_score)}/100`,
      "Sub-scores:",
      ...Object.entries(result.sub_scores || {}).map(([k, v]) => `- ${k}: ${Math.round(v)}`),
      "",
      "Summary:",
      result.summary,
      "",
      "Action items:",
      ...result.action_items.map((a) => `- ${a}`),
      "",
      "Keyword gaps:",
      ...(result.keyword_gaps || []).map((k) => `- ${k}`),
      "",
      "Tailored bullets:",
      ...(result.tailored_bullets || []).map((b) => `- ${b}`),
      "",
      "Cover letter:",
      result.cover_letter,
    ].join("\n");
    const blob = new Blob([report], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "talentmatch-report.txt";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <main className="max-w-6xl mx-auto px-6 py-12 lg:py-16 space-y-10 lg:space-y-12">
      <div className="grid-overlay absolute inset-0 pointer-events-none" />

      <section className="relative">
        <div className="inline-flex items-center gap-3 rounded-full glass px-4 py-2 text-sm text-ink-700">
          <BoltIcon className="h-4 w-4 text-accent-700" />
          Multi-agent RAG powered by LangGraph + Supabase
        </div>
        <div className="mt-6 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <p className="text-sm uppercase tracking-[0.3em] text-ink-700 font-semibold">TalentMatchAI</p>
            <h1 className="mt-3 text-4xl lg:text-5xl font-bold text-ink-900 font-display leading-tight">
              See how well you match a role before applying.
            </h1>
            <p className="mt-4 text-lg text-ink-700 max-w-2xl">
              Paste your resume and a job description to get an applicant-focused fit assessment, strengths, gaps, and
              next steps to improve your odds.
            </p>
            <div className="mt-6 flex gap-3 flex-wrap">
              {["FastAPI", "LangChain", "LangGraph", "Supabase pgvector", "Next.js + Tailwind"].map((tag) => (
                <span key={tag} className="glass px-3 py-1 text-sm rounded-full text-ink-700">
                  {tag}
                </span>
              ))}
            </div>
          </div>
          <div className="glass rounded-2xl px-4 py-3 text-sm text-ink-700 w-full lg:w-auto">
            <div className="flex items-center gap-2">
              <DocumentMagnifyingGlassIcon className="h-5 w-5 text-accent-700" />
              <div>
                <p className="font-semibold text-ink-900">API Base</p>
                <p className="text-xs text-ink-700">{API_BASE}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8">
        <div className="glass rounded-3xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold text-ink-900">Resume</h2>
            <button
              className="text-sm text-accent-700 hover:text-accent-500 transition"
              onClick={useSample}
              type="button"
            >
              Use sample data
            </button>
          </div>
          <textarea
            value={resume}
            onChange={(e) => setResume(e.target.value)}
            placeholder="Paste resume text or bullets"
            className="w-full h-64 resize-none rounded-2xl border border-ink-100 bg-white/70 px-4 py-3 text-ink-900 focus:outline-none focus:ring-2 focus:ring-accent-500"
          />
          <div className="flex flex-col gap-3 text-sm text-ink-700">
            <label className="flex flex-col gap-2">
              <span className="text-xs text-ink-600">Auto-extract (PDF/TXT/DOC)</span>
              <input
                type="file"
                accept=".pdf,.txt,.doc,.docx"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleFileUpload(file);
                }}
                className="text-xs text-ink-700"
              />
            </label>
            {uploadStatus && <p className="text-xs text-accent-700">{uploadStatus}</p>}
          </div>
        </div>

        <div className="glass rounded-3xl p-6 space-y-4 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold text-ink-900">Job Description</h2>
            <span className="text-xs text-ink-600">Required</span>
          </div>
          <textarea
            value={job}
            onChange={(e) => setJob(e.target.value)}
            placeholder="Paste the JD to compare"
            className="w-full h-64 resize-none rounded-2xl border border-ink-100 bg-white/70 px-4 py-3 text-ink-900 focus:outline-none focus:ring-2 focus:ring-accent-500"
          />
          <div className="flex flex-wrap items-center gap-3 text-xs text-ink-700">
            <button
              type="button"
              onClick={addSavedJD}
              className="rounded-full border border-ink-100 px-3 py-1 hover:border-accent-500 transition"
            >
              Save this JD
            </button>
            <span className="text-ink-500">Current JD label:</span>
            <input
              value={jobTitle}
              onChange={(e) => setJobTitle(e.target.value)}
              className="rounded-full border border-ink-100 bg-white/70 px-2 py-1 text-ink-900 text-xs focus:outline-none focus:ring-1 focus:ring-accent-500"
            />
          </div>
          <button
            type="button"
            onClick={handleAnalyze}
            disabled={loading || !resume || !job}
            className={clsx(
              "w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-ink-900 text-white px-4 py-3 text-sm font-semibold transition",
              "shadow-card",
              (loading || !resume || !job) && "opacity-60 cursor-not-allowed"
            )}
          >
            {loading ? <ArrowPathIcon className="h-4 w-4 animate-spin" /> : <BoltIcon className="h-4 w-4" />}
            {loading ? "Running LangGraph..." : "Analyze fit"}
          </button>
          {error && <p className="text-sm text-red-600">{error}</p>}
        </div>
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4 lg:gap-6">
        <div className="glass rounded-3xl p-5 lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-ink-600 font-semibold">JD Library</p>
              <p className="text-base font-semibold text-ink-900">Saved roles (quick compare)</p>
            </div>
            <span className="text-xs text-ink-500">Pick a role to auto-fill</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {savedJDs.map((item, idx) => (
              <div
                key={`${item.title}-${idx}`}
                className="rounded-2xl border border-ink-100 bg-white/80 p-4 space-y-2 hover:shadow-card transition"
              >
                <p className="text-sm font-semibold text-ink-900 line-clamp-2">{item.title}</p>
                <p className="text-xs text-ink-600 line-clamp-3">{item.description}</p>
                <button
                  onClick={() => loadSavedJD(item.title, item.description)}
                  className="text-xs text-accent-700 hover:text-accent-500 font-semibold"
                >
                  Load JD
                </button>
              </div>
            ))}
          </div>
        </div>
        <div className="glass rounded-3xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-ink-600 font-semibold">History</p>
              <p className="text-base font-semibold text-ink-900">Recent comparisons</p>
            </div>
          </div>
          <div className="space-y-2 text-sm">
            {recentComparisons.length === 0 && <p className="text-ink-600">Run an analysis to see history.</p>}
            {recentComparisons.map((item) => (
              <div
                key={item.timestamp}
                className="flex items-center justify-between rounded-xl border border-ink-100 bg-white/80 px-3 py-2"
              >
                <div>
                  <p className="font-semibold text-ink-900">{item.title}</p>
                  <p className="text-xs text-ink-600">
                    {new Date(item.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </p>
                </div>
                <span className="text-sm font-semibold text-accent-700">{item.score}/100</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4 lg:gap-6">
        <div className="glass rounded-3xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-ink-600 font-semibold">Weights</p>
              <p className="text-base font-semibold text-ink-900">Custom weighting</p>
            </div>
            <span className="text-xs text-ink-500">Shift emphasis</span>
          </div>
          {[
            { key: "core_skills", label: "Core skills" },
            { key: "frameworks", label: "Frameworks/ML" },
            { key: "cloud", label: "Cloud/DevOps" },
            { key: "agents_rag", label: "Agents/RAG" },
            { key: "experience", label: "Experience level" },
          ].map((item) => (
            <div key={item.key} className="flex items-center gap-3">
              <span className="w-32 text-sm text-ink-800">{item.label}</span>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={Math.round((weights[item.key] || 0) * 100)}
                onChange={(e) => handleWeightChange(item.key, Number(e.target.value))}
                className="flex-1 accent-accent-500"
              />
              <span className="text-xs text-ink-600 w-10 text-right">{Math.round((weights[item.key] || 0) * 100)}%</span>
            </div>
          ))}
        </div>

        <div className="glass rounded-3xl p-5 space-y-4 lg:col-span-2">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-ink-600 font-semibold">Progress</p>
              <p className="text-base font-semibold text-ink-900">Score improvement tracker</p>
            </div>
            <span className="text-xs text-ink-500">Last {progress.length} versions</span>
          </div>
          <div className="space-y-2">
            {progress.length === 0 && <p className="text-ink-600 text-sm">Run analyses to see progress.</p>}
            {progress.map((p, idx) => {
              const prev = progress[idx + 1];
              const delta = prev ? p.score - prev.score : 0;
              return (
                <div
                  key={p.version}
                  className="flex items-center justify-between rounded-2xl border border-ink-100 bg-white/80 px-3 py-2"
                >
                  <div>
                    <p className="text-sm font-semibold text-ink-900">
                      v{p.version} · {p.label}
                    </p>
                    <p className="text-xs text-ink-600">Sub-scores: core {Math.round(p.sub_scores?.core_skills ?? 0)} | fw {Math.round(p.sub_scores?.frameworks ?? 0)} | cloud {Math.round(p.sub_scores?.cloud ?? 0)} | agents {Math.round(p.sub_scores?.agents_rag ?? 0)}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-ink-900">{p.score}/100</span>
                    {delta !== 0 && (
                      <span className={clsx("text-xs font-semibold", delta > 0 ? "text-green-600" : "text-red-600")}>
                        {delta > 0 ? "+" : ""}
                        {delta}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {result && (
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8">
          <div className="glass rounded-3xl p-6 lg:col-span-2 space-y-5">
            <div className="flex items-center gap-2">
              <CheckCircleIcon className="h-5 w-5 text-accent-700" />
              <p className="text-sm uppercase tracking-[0.2em] text-ink-700 font-semibold">Summary</p>
            </div>
            <p className="text-lg text-ink-900 leading-relaxed whitespace-pre-line">{result.summary}</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {result.insights.map((insight) => (
                <div key={insight.title} className="rounded-2xl border border-ink-100 bg-white/70 p-4 space-y-1">
                  <p className="text-sm font-semibold text-ink-900">{insight.title}</p>
                  <p className="text-sm text-ink-700">{insight.detail}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            <div className="glass rounded-3xl p-5 space-y-3">
              <p className="text-sm text-ink-600">Match score</p>
              <div className="flex items-baseline gap-2">
                <span className="text-4xl font-bold text-ink-900 font-display">{Math.round(result.match_score)}</span>
                <span className="text-sm text-ink-600">/100</span>
              </div>
              <div className="mt-2 h-2 w-full rounded-full bg-ink-100">
                <div
                  className="h-2 rounded-full bg-gradient-to-r from-accent-500 to-ink-700"
                  style={{ width: `${Math.min(result.match_score, 100)}%` }}
                />
              </div>
            </div>

            <div className="glass rounded-3xl p-5 space-y-3">
              <p className="text-sm font-semibold text-ink-900">Keyword gaps</p>
              <div className="flex flex-wrap gap-2">
                {(result.keyword_gaps ?? []).map((kw, idx) => (
                  <span
                    key={idx}
                    className="rounded-full bg-white/80 border border-ink-100 px-3 py-1 text-xs text-ink-800"
                  >
                    {kw}
                  </span>
                ))}
                {(result.keyword_gaps ?? []).length === 0 && (
                  <span className="text-xs text-ink-600">No obvious gaps detected.</span>
                )}
              </div>
            </div>

            <div className="glass rounded-3xl p-5 space-y-3">
              <p className="text-sm font-semibold text-ink-900">Tailored resume bullets</p>
              <ul className="space-y-2 text-sm text-ink-700">
                {(result.tailored_bullets ?? []).map((b, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="mt-1 h-2 w-2 rounded-full bg-accent-500" />
                    <span>{b}</span>
                  </li>
                ))}
                {(result.tailored_bullets ?? []).length === 0 && (
                  <li className="text-xs text-ink-600">No tailored bullets generated.</li>
                )}
              </ul>
            </div>

            <div className="glass rounded-3xl p-5 space-y-3">
              <p className="text-sm font-semibold text-ink-900">Cover letter / outreach draft</p>
              <div className="rounded-2xl border border-ink-100 bg-white/70 p-3 text-sm text-ink-800 whitespace-pre-line">
                {result.cover_letter || "No cover letter generated."}
              </div>
            </div>

            <div className="glass rounded-3xl p-5 space-y-3">
              <p className="text-sm font-semibold text-ink-900">Action items</p>
              <ul className="space-y-2 text-sm text-ink-700">
                {result.action_items.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="mt-1 h-2 w-2 rounded-full bg-accent-500" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="glass rounded-3xl p-5 space-y-3">
              <p className="text-sm font-semibold text-ink-900">Skill heatmap</p>
              <div className="space-y-3">
                {Object.entries(result.sub_scores || {}).map(([key, value]) => {
                  const colors: Record<string, string> = {
                    core_skills: "from-green-400 via-emerald-500 to-green-700",
                    frameworks: "from-sky-400 via-blue-500 to-indigo-700",
                    cloud: "from-amber-400 via-orange-500 to-amber-700",
                    agents_rag: "from-fuchsia-400 via-pink-500 to-rose-700",
                    experience: "from-cyan-400 via-teal-500 to-cyan-700",
                  };
                  const badge: Record<string, string> = {
                    core_skills: "bg-green-100 text-green-800",
                    frameworks: "bg-blue-100 text-blue-800",
                    cloud: "bg-amber-100 text-amber-800",
                    agents_rag: "bg-pink-100 text-pink-800",
                    experience: "bg-cyan-100 text-cyan-800",
                  };
                  const label = key.replace("_", " ");
                  return (
                    <div key={key} className="space-y-1">
                      <div className="flex items-center justify-between text-xs text-ink-700">
                        <span className="capitalize inline-flex items-center gap-2">
                          <span className={clsx("px-2 py-1 rounded-full text-[10px] font-semibold", badge[key] || "bg-ink-100 text-ink-800")}>
                            {label}
                          </span>
                        </span>
                        <span className="font-semibold text-ink-900">{Math.round(value)}/100</span>
                      </div>
                      <div className="h-2.5 w-full rounded-full bg-ink-100 overflow-hidden shadow-inner">
                        <div
                          className={clsx("h-2.5 rounded-full bg-gradient-to-r", colors[key] || "from-accent-400 to-ink-700")}
                          style={{ width: `${Math.min(value, 100)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="flex flex-wrap gap-2 text-xs text-ink-700">
                <button
                  type="button"
                  onClick={copySummary}
                  className="rounded-full border border-ink-100 px-3 py-1 hover:border-accent-500 transition"
                >
                  Copy summary
                </button>
                <button
                  type="button"
                  onClick={downloadReport}
                  className="rounded-full border border-ink-100 px-3 py-1 hover:border-accent-500 transition"
                >
                  Export report (txt/PDF via print)
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="rounded-full border border-ink-100 px-3 py-1 hover:border-accent-500 transition"
                >
                  Print/Save PDF
                </button>
              </div>
            </div>
          </div>
        </section>
      )}
    </main>
  );
}
