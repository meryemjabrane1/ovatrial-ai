"use client";

import { Check, Clock, LoaderCircle } from "lucide-react";
import { useEffect, useState } from "react";
import type { StepId } from "@/lib/types";
import type { AnalysisState } from "./useAnalysis";

const STEPS: { id: StepId; title: string; caption: string }[] = [
  { id: "read", title: "Read patient record", caption: "PDF, Word, text or image" },
  { id: "extract", title: "Build clinical profile", caption: "Treatment history, platinum status, biomarkers" },
  { id: "triage", title: "Shortlist trials", caption: "Rank the recruiting catalogue for relevance" },
  { id: "screen", title: "Check eligibility criteria", caption: "Criterion-by-criterion, with evidence" },
  { id: "summary", title: "Rank and explain", caption: "To-collect list and patient summary" },
];

const ENGINE_STYLE = {
  live: "bg-brand-50 text-brand-800 ring-brand-600/20",
  replay: "bg-indigo-50 text-indigo-800 ring-indigo-600/20",
  mock: "bg-amber-50 text-amber-800 ring-amber-600/25",
} as const;

export default function PipelineSteps({ state, catalogueCount }: { state: AnalysisState; catalogueCount: number }) {
  const elapsed = useElapsed(state);
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-slate-900">Analysis pipeline</h2>
        <span className="flex items-center gap-1 font-mono text-xs tabular-nums text-slate-500">
          <Clock className="size-3.5" /> {elapsed}
        </span>
      </div>
      {state.engine && (
        <div className={`mb-4 rounded-lg px-3 py-2 text-xs font-medium ring-1 ring-inset ${ENGINE_STYLE[state.engine.engine]}`}>
          {state.engine.note}
        </div>
      )}
      <ol className="relative">
        {STEPS.map((step, i) => {
          const s = state.steps[step.id];
          const failed = state.status === "error" && s.status === "active";
          const detail = s.detail ?? (step.id === "triage" ? `${catalogueCount} recruiting trials` : undefined);
          return (
            <li key={step.id} className="relative flex gap-3 pb-4 last:pb-0">
              {i < STEPS.length - 1 && (
                <span
                  className={`absolute left-[13px] top-7 h-[calc(100%-20px)] w-px ${s.status === "done" ? "bg-brand-300" : "bg-slate-200"}`}
                />
              )}
              <span
                className={`relative z-10 flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                  failed
                    ? "bg-rose-100 text-rose-700"
                    : s.status === "done"
                      ? "bg-brand-600 text-white"
                      : s.status === "active"
                        ? "bg-brand-50 text-brand-700 ring-2 ring-brand-500"
                        : "bg-slate-100 text-slate-400"
                }`}
              >
                {s.status === "done" ? (
                  <Check className="size-4" />
                ) : s.status === "active" && !failed ? (
                  <LoaderCircle className="size-4 animate-spin" />
                ) : (
                  i + 1
                )}
              </span>
              <div className="min-w-0 pt-0.5">
                <div className={`text-sm font-medium ${s.status === "pending" ? "text-slate-400" : "text-slate-900"}`}>
                  {step.title}
                </div>
                <div className="truncate text-xs text-slate-500">
                  {s.status === "pending" ? step.caption : detail ?? step.caption}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function useElapsed(state: AnalysisState) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (state.status !== "running") return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [state.status]);
  let ms = 0;
  // A replay runs faster than the original; once finished, show the recorded duration.
  if (state.engine?.engine === "replay" && state.status === "done" && state.elapsedMs != null) ms = state.elapsedMs;
  else if (state.startedAt) ms = (state.finishedAt ?? now) - state.startedAt;
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
