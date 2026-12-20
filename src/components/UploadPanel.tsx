"use client";

import { Download, FileText, FileUp, FlaskConical, ListChecks, Microscope, Sparkles } from "lucide-react";
import { useRef, useState } from "react";
import { MAX_UPLOAD_LABEL } from "@/lib/limits";

export interface SampleCard {
  id: string;
  file: string;
  name: string;
  tagline: string;
  tags: string[];
  recorded: boolean;
}

interface Props {
  catalogueCount: number;
  samples: SampleCard[];
  live: boolean;
  model: string;
  onFile: (file: File) => void;
  onSample: (sample: SampleCard) => void;
}

const ACCEPT = ".pdf,.docx,.txt,.md,.png,.jpg,.jpeg,.webp";

export default function UploadPanel({ catalogueCount, samples, live, model, onFile, onSample }: Props) {
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) onFile(file);
  };

  return (
    <main className="flex-1">
      <section className="relative overflow-hidden border-b border-slate-200 bg-white">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_80%_at_85%_0%,rgba(42,151,144,0.10),transparent_60%)]" />
        <div className="relative mx-auto grid max-w-[1200px] gap-10 px-6 py-14 lg:grid-cols-[1.05fr_1fr] lg:py-20">
          <div className="flex flex-col justify-center">
            <span className="mb-4 inline-flex w-fit items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-medium text-brand-700 ring-1 ring-inset ring-brand-600/20">
              <Sparkles className="size-3.5" /> AI-assisted pre-screening
            </span>
            <h1 className="text-4xl font-semibold tracking-tight text-slate-900 lg:text-[44px] lg:leading-[1.1]">
              Find the right trial for recurrent ovarian cancer, <span className="text-brand-600">in minutes.</span>
            </h1>
            <p className="mt-5 max-w-xl text-[17px] leading-relaxed text-slate-600">
              Drop in a clinical summary. OvaTrial AI builds the patient&apos;s profile, screens every recruiting
              trial in Spain criterion by criterion, and shows the evidence behind each match for you to confirm.
            </p>
            <dl className="mt-8 grid max-w-lg grid-cols-3 gap-4">
              <Stat value={String(catalogueCount)} label="recruiting ovarian cancer trials in Spain" />
              <Stat value="Criterion-level" label="evidence for every decision" />
              <Stat value="Clinician" label="validates every match" />
            </dl>
          </div>

          <div className="flex flex-col gap-4">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={onDrop}
              onClick={() => inputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && inputRef.current?.click()}
              className={`group flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-8 py-12 text-center transition ${
                dragging
                  ? "border-brand-500 bg-brand-50"
                  : "border-slate-300 bg-slate-50/60 hover:border-brand-400 hover:bg-brand-50/40"
              }`}
            >
              <div className="mb-4 flex size-14 items-center justify-center rounded-2xl bg-white shadow-sm ring-1 ring-slate-200 transition group-hover:scale-105">
                <FileUp className="size-6 text-brand-600" />
              </div>
              <p className="text-base font-medium text-slate-900">Drop the patient file here</p>
              <p className="mt-1 text-sm text-slate-500">or click to browse · PDF, Word, text or scanned image · up to {MAX_UPLOAD_LABEL}</p>
              <input
                ref={inputRef}
                type="file"
                accept={ACCEPT}
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) onFile(f);
                  e.target.value = "";
                }}
              />
            </div>
            <EngineNote live={live} model={model} />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1200px] px-6 py-10">
        <div className="mb-4 flex items-end justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Try a synthetic patient</h2>
            <p className="text-sm text-slate-500">
              Made-up records written for this demo. Analyse one directly, or download the PDF and drop it above.
            </p>
          </div>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {samples.map((s) => (
            <div key={s.id} className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md">
              <div className="flex items-start gap-3">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                  <FileText className="size-5" />
                </div>
                <div className="min-w-0">
                  <div className="font-medium text-slate-900">{s.name}</div>
                  <div className="text-sm text-slate-600">{s.tagline}</div>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-1.5">
                {s.tags.map((t) => (
                  <span key={t} className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                    {t}
                  </span>
                ))}
              </div>
              <div className="mt-5 flex items-center gap-2 pt-1">
                <button
                  onClick={() => onSample(s)}
                  className="flex-1 rounded-lg bg-brand-600 px-3 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-brand-700"
                >
                  Analyse
                </button>
                <a
                  href={`/samples/${s.file}`}
                  download
                  className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 ring-1 ring-inset ring-slate-200 hover:bg-slate-50"
                >
                  <Download className="size-4" /> PDF
                </a>
              </div>
              {!live && (
                <p className="mt-3 text-xs text-slate-500">
                  {s.recorded ? "Replays a recorded AI analysis" : "Offline preview with keyword rules"}
                </p>
              )}
            </div>
          ))}
        </div>

        <div className="mt-12 grid gap-4 md:grid-cols-3">
          <HowStep icon={<FileText className="size-5" />} n={1} title="Read the record">
            Clinical summaries, referral letters and pathology reports in PDF, Word or scanned images.
          </HowStep>
          <HowStep icon={<Microscope className="size-5" />} n={2} title="Build the HGSOC profile">
            Platinum-free interval, prior lines, PARP inhibitor and bevacizumab history, BRCA/HRD, FRα, ECOG,
            with a quote from the record behind each fact.
          </HowStep>
          <HowStep icon={<ListChecks className="size-5" />} n={3} title="Screen and explain">
            Every shortlisted trial is checked criterion by criterion, ranked, and turned into a to-collect list
            and a plain-language summary for the patient.
          </HowStep>
        </div>
      </section>
    </main>
  );
}

function EngineNote({ live, model }: { live: boolean; model: string }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm">
      <FlaskConical className={`mt-0.5 size-4 shrink-0 ${live ? "text-brand-600" : "text-amber-600"}`} />
      {live ? (
        <p className="text-slate-600">
          <span className="font-medium text-slate-900">Live AI analysis</span> with {model}. Records are sent to the
          model provider&apos;s API; use synthetic or de-identified data only.
        </p>
      ) : (
        <p className="text-slate-600">
          <span className="font-medium text-slate-900">No API key configured.</span> Sample patients replay a recorded
          analysis, or fall back to keyword rules. Add <code className="rounded bg-slate-100 px-1">DEEPSEEK_API_KEY</code> to{" "}
          <code className="rounded bg-slate-100 px-1">.env.local</code> to analyse your own files.
        </p>
      )}
    </div>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div>
      <dt className="text-xl font-semibold tracking-tight text-slate-900">{value}</dt>
      <dd className="mt-0.5 text-xs leading-snug text-slate-500">{label}</dd>
    </div>
  );
}

function HowStep({ icon, n, title, children }: { icon: React.ReactNode; n: number; title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white/60 p-5">
      <div className="flex items-center gap-3">
        <div className="flex size-9 items-center justify-center rounded-lg bg-slate-900 text-white">{icon}</div>
        <div className="text-xs font-medium uppercase tracking-wider text-slate-400">Step {n}</div>
      </div>
      <div className="mt-3 font-medium text-slate-900">{title}</div>
      <p className="mt-1 text-sm leading-relaxed text-slate-600">{children}</p>
    </div>
  );
}
