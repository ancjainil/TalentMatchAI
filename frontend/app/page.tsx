"use client";

import Link from "next/link";

const navItems = [
  { href: "/analyze", label: "Analyze fit" },
  { href: "/jobs", label: "Jobs finder" },
  { href: "/tools", label: "Tools & history" },
];

export default function Page() {
  return (
    <main className="max-w-5xl mx-auto px-6 py-16 lg:py-20 space-y-12">
      <div className="grid-overlay absolute inset-0 pointer-events-none" />

      <section className="space-y-6">
        <div className="inline-flex items-center gap-3 rounded-full glass px-4 py-2 text-sm text-ink-700">
          Applicant copilot · LangGraph + Supabase
        </div>
        <div className="space-y-4">
          <p className="text-sm uppercase tracking-[0.3em] text-ink-700 font-semibold">TalentMatchAI</p>
          <h1 className="text-4xl lg:text-5xl font-bold text-ink-900 font-display leading-tight">
            Check your fit, tune your resume, and prep for outreach.
          </h1>
          <p className="text-lg text-ink-700 max-w-3xl">
            Use the analyzer to score your resume against a JD, then hop into tools for saved roles, progress tracking,
            weighting, and exports. Clean, multi-page flow—no clutter.
          </p>
          <div className="flex flex-wrap gap-3">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-full bg-ink-900 text-white px-4 py-2 text-sm font-semibold shadow-card hover:bg-ink-800 transition"
              >
                {item.label}
              </Link>
            ))}
            <div className="inline-flex items-center gap-2 text-xs text-ink-700">
              <span className="h-2 w-2 rounded-full bg-accent-500" />
              Workflows split across pages; no modals.
            </div>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="glass rounded-3xl p-5 space-y-3">
          <p className="text-sm font-semibold text-ink-900">Analyze fit</p>
          <p className="text-sm text-ink-700">
            Paste your resume and a JD to get a structured summary, sub-scores, and applicant-focused next steps.
          </p>
          <Link href="/analyze" className="text-sm text-accent-700 font-semibold hover:text-accent-500">
            Go to analyzer →
          </Link>
        </div>
        <div className="glass rounded-3xl p-5 space-y-3">
          <p className="text-sm font-semibold text-ink-900">Tools & history</p>
          <p className="text-sm text-ink-700">
            Manage saved roles, adjust custom weighting, review progress, and export/share reports without cluttering
            the main flow.
          </p>
          <Link href="/tools" className="text-sm text-accent-700 font-semibold hover:text-accent-500">
            Open tools →
          </Link>
        </div>
        <div className="glass rounded-3xl p-5 space-y-3">
          <p className="text-sm font-semibold text-ink-900">How it works</p>
          <p className="text-sm text-ink-700">
            FastAPI + LangGraph backend with semantic scoring and tailored guidance; frontend in Next.js/Tailwind.
          </p>
          <p className="text-xs text-ink-600">Built for applicants first.</p>
        </div>
      </section>
    </main>
  );
}
