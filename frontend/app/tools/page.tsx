"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import clsx from "clsx";

type SubScores = Record<string, number>;

type ProgressItem = {
  version: number;
  score: number;
  sub_scores: SubScores;
  label: string;
};

type Comparison = { title: string; score: number; timestamp: number };
type SavedJD = { title: string; description: string };

export default function ToolsPage() {
  const [savedJDs, setSavedJDs] = useState<SavedJD[]>([]);
  const [recentComparisons, setRecentComparisons] = useState<Comparison[]>([]);
  const [progress, setProgress] = useState<ProgressItem[]>([]);
  const [weights, setWeights] = useState<Record<string, number>>({
    core_skills: 0.2,
    frameworks: 0.2,
    cloud: 0.2,
    agents_rag: 0.2,
    experience: 0.2,
  });
  const [currentJD, setCurrentJD] = useState<SavedJD | null>(null);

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
      if (cur) setCurrentJD(JSON.parse(cur));
    } catch {
      /* ignore */
    }
  }, []);

  const handleWeightChange = (key: string, value: number) => {
    const next = { ...weights, [key]: value / 100 };
    setWeights(next);
    localStorage.setItem("tm_weights", JSON.stringify(next));
  };

  const applyJDToAnalyzer = (jd: SavedJD) => {
    localStorage.setItem("tm_current_jd", JSON.stringify(jd));
    setCurrentJD(jd);
  };

  const heatColor = (k: string) =>
    ({
      core_skills: "from-green-400 via-emerald-500 to-green-700",
      frameworks: "from-sky-400 via-blue-500 to-indigo-700",
      cloud: "from-amber-400 via-orange-500 to-amber-700",
      agents_rag: "from-fuchsia-400 via-pink-500 to-rose-700",
      experience: "from-cyan-400 via-teal-500 to-cyan-700",
    }[k] || "from-accent-400 to-ink-700");

  return (
    <main className="max-w-6xl mx-auto px-6 py-14 space-y-10">
      <div className="grid-overlay absolute inset-0 pointer-events-none" />
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm uppercase tracking-[0.3em] text-ink-700 font-semibold">TalentMatchAI</p>
          <h1 className="text-3xl lg:text-4xl font-bold text-ink-900 font-display">Tools & history</h1>
          <p className="text-sm text-ink-600">Manage saved roles, weights, and review progress—separate from the analyzer.</p>
        </div>
        <Link href="/analyze" className="text-sm font-semibold text-accent-700 hover:text-accent-500">
          ← Back to analyzer
        </Link>
      </div>

      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4 lg:gap-6">
        <div className="glass rounded-3xl p-5 lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-ink-600 font-semibold">Saved roles</p>
              <p className="text-base font-semibold text-ink-900">JD library</p>
            </div>
            <span className="text-xs text-ink-500">Syncs from analyzer page</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {savedJDs.length === 0 && <p className="text-sm text-ink-600">No saved JDs yet. Save from the analyzer.</p>}
            {savedJDs.map((item, idx) => (
              <div
                key={`${item.title}-${idx}`}
                className="rounded-2xl border border-ink-100 bg-white/80 p-4 space-y-2 hover:shadow-card transition"
              >
                <p className="text-sm font-semibold text-ink-900 line-clamp-2">{item.title}</p>
                <p className="text-xs text-ink-600 line-clamp-3">{item.description}</p>
                <button
                  onClick={() => applyJDToAnalyzer(item)}
                  className="text-xs text-accent-700 hover:text-accent-500 font-semibold"
                >
                  Set for analyzer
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
            <span className="text-xs text-ink-500">Syncs to analyzer</span>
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
            <span className="text-xs text-ink-500">Shows latest from analyzer</span>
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
                    <p className="text-xs text-ink-600">
                      Sub-scores: core {Math.round(p.sub_scores?.core_skills ?? 0)} | fw{" "}
                      {Math.round(p.sub_scores?.frameworks ?? 0)} | cloud {Math.round(p.sub_scores?.cloud ?? 0)} | agents{" "}
                      {Math.round(p.sub_scores?.agents_rag ?? 0)}
                    </p>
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

      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4 lg:gap-6">
        <div className="glass rounded-3xl p-5 space-y-3">
          <p className="text-sm font-semibold text-ink-900">Current JD set for analyzer</p>
          {currentJD ? (
            <div className="rounded-2xl border border-ink-100 bg-white/80 p-4 space-y-2">
              <p className="text-sm font-semibold text-ink-900">{currentJD.title}</p>
              <p className="text-sm text-ink-700 whitespace-pre-line">{currentJD.description}</p>
              <Link href="/analyze" className="text-xs text-accent-700 font-semibold hover:text-accent-500">
                Open analyzer with this JD →
              </Link>
            </div>
          ) : (
            <p className="text-sm text-ink-600">Set a JD from the library above to prefill the analyzer.</p>
          )}
        </div>
        <div className="glass rounded-3xl p-5 space-y-3">
          <p className="text-sm font-semibold text-ink-900">Export & sharing</p>
          <p className="text-sm text-ink-700">
            Use the analyzer page to copy summaries or export reports; this tools page keeps your resources organized.
          </p>
          <Link href="/analyze" className="text-xs text-accent-700 font-semibold hover:text-accent-500">
            Go to analyzer to export →
          </Link>
        </div>
      </section>
    </main>
  );
}
