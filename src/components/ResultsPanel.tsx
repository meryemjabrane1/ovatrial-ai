"use client";

import {
  ChevronRight,
  ClipboardList,
  LoaderCircle,
  MapPin,
  MessageCircleHeart,
  Printer,
  RotateCcw,
  TriangleAlert,
} from "lucide-react";
import { useMemo, useState } from "react";
import type { TrialMatch } from "@/lib/types";
import { OVERALL, OverallPill, phaseLabel, sortMatches } from "./status";
import type { AnalysisState } from "./useAnalysis";

type Tab = "trials" | "collect" | "patient";

export default function ResultsPanel({
  state,
  onSelect,
  onRetry,
}: {
  state: AnalysisState;
  onSelect: (m: TrialMatch) => void;
  onRetry: () => void;
}) {
  const [tab, setTab] = useState<Tab>("trials");
  const sorted = useMemo(() => sortMatches(state.matches), [state.matches]);
  const pending = (state.shortlist?.items ?? []).filter(
    (i) => !state.matches.some((m) => m.nctId === i.nctId) && !state.trialErrors.some((t) => t.nctId === i.nctId),
  );
  const counts = useMemo(() => {
    const c = { eligible: 0, likely_eligible: 0, needs_information: 0, not_eligible: 0 };
    for (const m of state.matches) c[m.overall]++;
    return c;
  }, [state.matches]);

  return (
    <section className="min-w-0 space-y-5">
      {state.status === "error" && (
        <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">
          <TriangleAlert className="mt-0.5 size-5 shrink-0 text-rose-600" />
          <div className="flex-1">
            <div className="font-medium">The analysis stopped</div>
            <p className="mt-0.5 text-rose-800">{state.error}</p>
          </div>
          <button onClick={onRetry} className="flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 font-medium text-rose-800 ring-1 ring-inset ring-rose-200 hover:bg-rose-100">
            <RotateCcw className="size-4" /> Start over
          </button>
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">Trial matches</h1>
            <p className="mt-1 text-sm text-slate-500">
              {state.shortlist
                ? `${state.shortlist.items.length} trials shortlisted from ${state.shortlist.considered} recruiting in Spain · ${state.matches.length} screened in detail`
                : state.status === "running"
                  ? "Reading the record and ranking the trial catalogue…"
                  : "No results"}
            </p>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {(Object.keys(OVERALL) as (keyof typeof OVERALL)[]).map((k) => (
              <div key={k} className="min-w-20 rounded-xl bg-slate-50 px-3 py-2 ring-1 ring-inset ring-slate-200/70">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                  <span className={`size-1.5 rounded-full ${OVERALL[k].dot}`} />
                  {OVERALL[k].short}
                </div>
                <div className="mt-0.5 text-xl font-semibold tabular-nums text-slate-900">{counts[k]}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-5 flex gap-1 border-b border-slate-200">
          <TabButton active={tab === "trials"} onClick={() => setTab("trials")}>
            Ranked trials
          </TabButton>
          <TabButton active={tab === "collect"} onClick={() => setTab("collect")} badge={collectItems(state.matches).length || undefined}>
            <ClipboardList className="size-4" /> To collect
          </TabButton>
          <TabButton active={tab === "patient"} onClick={() => setTab("patient")}>
            <MessageCircleHeart className="size-4" /> Patient summary
          </TabButton>
        </div>
      </div>

      {tab === "trials" && (
        <div className="space-y-3">
          {sorted.map((m, i) => (
            <TrialCard key={m.nctId} match={m} rank={i + 1} onOpen={() => onSelect(m)} />
          ))}
          {state.trialErrors.map((t) => (
            <div key={t.nctId} className="flex items-start gap-4 rounded-2xl border border-slate-200 bg-white/70 p-5">
              <TriangleAlert className="mt-0.5 size-5 shrink-0 text-amber-500" />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium text-slate-700">{t.title}</div>
                <div className="mt-0.5 text-xs text-slate-500">
                  <span className="font-mono">{t.nctId}</span> · could not be screened automatically: {t.message} Review it manually.
                </div>
              </div>
            </div>
          ))}
          {state.status === "running" &&
            pending.map((p) => (
              <div key={p.nctId} className="flex items-center gap-4 rounded-2xl border border-dashed border-slate-300 bg-white/60 p-5">
                <LoaderCircle className="size-5 shrink-0 animate-spin text-brand-500" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium text-slate-700">{p.title}</div>
                  <div className="mt-0.5 text-xs text-slate-500">
                    <span className="font-mono">{p.nctId}</span> · checking eligibility criteria… · {p.reason}
                  </div>
                </div>
              </div>
            ))}
          {state.status === "running" && !state.shortlist &&
            [0, 1, 2].map((i) => <div key={i} className="shimmer h-28 rounded-2xl" />)}
          {state.status === "done" && !sorted.length && (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              No trials were shortlisted for this patient.
            </div>
          )}
        </div>
      )}

      {tab === "collect" && <CollectList matches={sorted} running={state.status === "running"} onSelect={onSelect} />}
      {tab === "patient" && <PatientSummaryView state={state} />}
    </section>
  );
}

function TabButton({
  active,
  onClick,
  badge,
  children,
}: {
  active: boolean;
  onClick: () => void;
  badge?: number;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`-mb-px flex items-center gap-1.5 border-b-2 px-3 py-2 text-sm font-medium transition ${
        active ? "border-brand-600 text-brand-700" : "border-transparent text-slate-500 hover:text-slate-800"
      }`}
    >
      {children}
      {badge != null && <span className="rounded-full bg-slate-100 px-1.5 text-[11px] text-slate-600">{badge}</span>}
    </button>
  );
}

function TrialCard({ match: m, rank, onOpen }: { match: TrialMatch; rank: number; onOpen: () => void }) {
  const applicable = m.counts.pass + m.counts.fail + m.counts.unknown;
  const cities = [...new Set(m.sites.map((s) => s.city).filter(Boolean))];
  const dim = m.overall === "not_eligible";
  return (
    <button
      onClick={onOpen}
      className={`animate-rise group w-full rounded-2xl border bg-white p-5 text-left shadow-sm transition hover:border-brand-300 hover:shadow-md ${
        dim ? "border-slate-200 opacity-75 hover:opacity-100" : "border-slate-200"
      }`}
    >
      <div className="flex items-start gap-4">
        <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-sm font-semibold text-white">{rank}</div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <OverallPill status={m.overall} />
            <span className="font-mono text-xs text-slate-500">{m.nctId}</span>
            <span className="text-xs text-slate-400">·</span>
            <span className="text-xs text-slate-500">{phaseLabel(m.phases)}</span>
            <span className="text-xs text-slate-400">·</span>
            <span className="truncate text-xs text-slate-500">{m.sponsor}</span>
          </div>
          <h3 className="mt-1.5 text-[15px] font-semibold leading-snug text-slate-900 group-hover:text-brand-800">
            {m.acronym ? `${m.acronym}: ` : ""}
            {m.title}
          </h3>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{m.summary}</p>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
            <div className="flex items-center gap-2">
              <div className="flex h-1.5 w-28 overflow-hidden rounded-full bg-slate-100">
                <span className="bg-emerald-500" style={{ width: `${applicable ? (m.counts.pass / applicable) * 100 : 0}%` }} />
                <span className="bg-amber-400" style={{ width: `${applicable ? (m.counts.unknown / applicable) * 100 : 0}%` }} />
                <span className="bg-rose-500" style={{ width: `${applicable ? (m.counts.fail / applicable) * 100 : 0}%` }} />
              </div>
              <span className="text-xs tabular-nums text-slate-600">
                <span className="font-medium text-emerald-700">{m.counts.pass} met</span>
                {" · "}
                <span className="font-medium text-amber-700">{m.counts.unknown} unknown</span>
                {" · "}
                <span className="font-medium text-rose-700">{m.counts.fail} failed</span>
              </span>
            </div>
            {cities.length > 0 && (
              <span className="flex items-center gap-1 text-xs text-slate-500">
                <MapPin className="size-3.5" />
                {cities.slice(0, 3).join(", ")}
                {cities.length > 3 ? ` +${cities.length - 3}` : ""}
              </span>
            )}
          </div>
        </div>
        <ChevronRight className="mt-1 size-5 shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-brand-500" />
      </div>
    </button>
  );
}

function collectItems(matches: TrialMatch[]) {
  const map = new Map<string, { item: string; trials: TrialMatch[] }>();
  for (const m of matches) {
    if (m.overall === "not_eligible") continue;
    for (const item of m.missingInformation) {
      const key = item.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
      const entry = map.get(key) ?? { item, trials: [] };
      entry.trials.push(m);
      map.set(key, entry);
    }
  }
  return [...map.values()].sort((a, b) => b.trials.length - a.trials.length);
}

function CollectList({
  matches,
  running,
  onSelect,
}: {
  matches: TrialMatch[];
  running: boolean;
  onSelect: (m: TrialMatch) => void;
}) {
  const items = collectItems(matches);
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="font-semibold text-slate-900">Information to collect before referral</h2>
      <p className="mt-1 text-sm text-slate-500">
        Gathered from the trials that are still open for this patient, most widely needed first.
        {running ? " Updating as trials are screened…" : ""}
      </p>
      {items.length === 0 ? (
        <p className="mt-6 text-sm text-slate-500">Nothing outstanding for the remaining trials.</p>
      ) : (
        <ul className="mt-4 divide-y divide-slate-100">
          {items.map(({ item, trials }) => (
            <li key={item} className="flex items-start gap-3 py-3">
              <span className="mt-0.5 size-4 shrink-0 rounded border border-slate-300" />
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium text-slate-800">{item}</div>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {trials.map((t) => (
                    <button
                      key={t.nctId}
                      onClick={() => onSelect(t)}
                      className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-600 hover:bg-brand-50 hover:text-brand-700"
                    >
                      {t.acronym ?? t.nctId}
                    </button>
                  ))}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function PatientSummaryView({ state }: { state: AnalysisState }) {
  const s = state.patientSummary;
  if (!s) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        {state.status === "running" ? (
          <span className="inline-flex items-center gap-2">
            <LoaderCircle className="size-4 animate-spin" /> The patient summary is written once all trials are screened…
          </span>
        ) : (
          "No patient summary available."
        )}
      </div>
    );
  }
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm print:border-0 print:shadow-none">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="text-xs font-medium uppercase tracking-wider text-brand-600">For the patient and family</div>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">{s.headline}</h2>
        </div>
        <button
          onClick={() => window.print()}
          className="flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm text-slate-600 ring-1 ring-inset ring-slate-200 hover:bg-slate-50 print:hidden"
        >
          <Printer className="size-4" /> Print
        </button>
      </div>
      <div className="mt-5 max-w-2xl space-y-4 text-[15px] leading-relaxed text-slate-700">
        {s.paragraphs.map((p, i) => (
          <p key={i}>{p}</p>
        ))}
      </div>
      {s.questionsForDoctor.length > 0 && (
        <div className="mt-6 max-w-2xl rounded-xl bg-brand-50 p-5">
          <h3 className="text-sm font-semibold text-brand-900">Questions you may want to ask</h3>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-brand-900">
            {s.questionsForDoctor.map((q, i) => (
              <li key={i}>{q}</li>
            ))}
          </ul>
        </div>
      )}
      <p className="mt-6 text-xs text-slate-500">
        Your oncologist decides with you whether any trial is suitable. Being listed here does not mean you are eligible.
      </p>
    </article>
  );
}
