"use client";

import { ArrowLeft, Database, ShieldCheck, TriangleAlert } from "lucide-react";
import { useState } from "react";
import type { PatientProfile, TrialMatch } from "@/lib/types";
import PipelineSteps from "./PipelineSteps";
import ProfilePanel from "./ProfilePanel";
import ResultsPanel from "./ResultsPanel";
import TrialDrawer from "./TrialDrawer";
import UploadPanel, { type SampleCard } from "./UploadPanel";
import { useAnalysis } from "./useAnalysis";

interface Props {
  catalogue: { count: number; fetchedAt: string };
  samples: SampleCard[];
  live: boolean;
  model: string;
}

export default function OvaTrialApp({ catalogue, samples, live, model }: Props) {
  const { state, run, reset } = useAnalysis();
  const [selected, setSelected] = useState<TrialMatch | null>(null);
  const fetched = new Date(catalogue.fetchedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

  const analyseFile = (file: File) => {
    const form = new FormData();
    form.append("file", file);
    run(form, file.name);
  };
  const analyseSample = (s: SampleCard) => {
    const form = new FormData();
    form.append("sample", s.id);
    run(form, s.file);
  };
  const rerun = (profile: PatientProfile) => {
    const name = `${(state.sourceName ?? "Profile").replace(/ \(edited\)$/, "")} (edited)`;
    const form = new FormData();
    form.append("profile", JSON.stringify(profile));
    form.append("sourceName", name);
    run(form, name, profile);
  };

  const idle = state.status === "idle";

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur print:hidden">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center gap-4 px-6">
          <button onClick={reset} className="flex items-center gap-2.5" aria-label="OvaTrial AI home">
            <Logo />
            <div className="text-left leading-tight">
              <div className="text-[15px] font-semibold tracking-tight text-slate-900">
                OvaTrial <span className="text-brand-600">AI</span>
              </div>
              <div className="text-[11px] text-slate-500">Trial matching · recurrent HGSOC</div>
            </div>
          </button>
          {!idle && (
            <button
              onClick={reset}
              className="ml-4 hidden items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm text-slate-600 hover:bg-slate-100 sm:flex"
            >
              <ArrowLeft className="size-4" /> New patient
            </button>
          )}
          <div className="ml-auto flex items-center gap-2">
            <span className="hidden items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-600 md:flex">
              <Database className="size-3.5" />
              {catalogue.count} recruiting trials · Spain · {fetched}
            </span>
            <span className="flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-800 ring-1 ring-inset ring-amber-600/20">
              <TriangleAlert className="size-3.5" />
              Research prototype · not for clinical use
            </span>
          </div>
        </div>
      </header>

      {idle ? (
        <UploadPanel
          catalogueCount={catalogue.count}
          samples={samples}
          live={live}
          model={model}
          onFile={analyseFile}
          onSample={analyseSample}
        />
      ) : (
        <main className="mx-auto grid w-full max-w-[1440px] flex-1 gap-6 px-6 py-6 lg:grid-cols-[400px_minmax(0,1fr)]">
          <aside className="space-y-6 lg:sticky lg:top-22 lg:max-h-[calc(100vh-6.5rem)] lg:self-start lg:overflow-y-auto lg:pb-2 print:hidden">
            <PipelineSteps state={state} catalogueCount={catalogue.count} />
            <ProfilePanel
              profile={state.profile}
              sourceName={state.sourceName}
              busy={state.status === "running"}
              onRerun={rerun}
            />
          </aside>
          <ResultsPanel state={state} onSelect={setSelected} onRetry={reset} />
        </main>
      )}

      <footer className="border-t border-slate-200 bg-white print:hidden">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-x-6 gap-y-1 px-6 py-3 text-xs text-slate-500">
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="size-3.5 text-brand-600" />
            Decision support only: every match must be reviewed by the treating oncologist.
          </span>
          <span>Use synthetic or fully de-identified records only.</span>
          <span className="ml-auto">Team 2 · M5 Clinical Informatics Innovation</span>
        </div>
      </footer>

      {selected && <TrialDrawer match={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}

function Logo() {
  return (
    <svg viewBox="0 0 32 32" className="size-9" aria-hidden>
      <rect width="32" height="32" rx="9" className="fill-brand-600" />
      <path d="M16 7.5c-3.6 0-6.2 2.7-6.2 6.2 0 4.8 6.2 10.8 6.2 10.8s6.2-6 6.2-10.8c0-3.5-2.6-6.2-6.2-6.2Z" fill="none" stroke="white" strokeWidth="2" />
      <path d="m13.2 13.8 2 2 3.8-4" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
