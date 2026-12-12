"use client";

import { Building2, ExternalLink, Quote, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { CriterionResult, CriterionStatus, TrialMatch } from "@/lib/types";
import { CriterionIcon, OverallPill, criterionLabel, phaseLabel } from "./status";

type Filter = "all" | CriterionStatus;

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "fail", label: "Failed" },
  { id: "unknown", label: "Unknown" },
  { id: "pass", label: "Passed" },
  { id: "not_applicable", label: "N/A" },
];

export default function TrialDrawer({ match: m, onClose }: { match: TrialMatch; onClose: () => void }) {
  const [filter, setFilter] = useState<Filter>(m.counts.fail ? "fail" : "all");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  const shown = useMemo(() => m.criteria.filter((c) => filter === "all" || c.status === filter), [m.criteria, filter]);
  const inclusion = shown.filter((c) => c.kind === "inclusion");
  const exclusion = shown.filter((c) => c.kind === "exclusion");
  const count = (f: Filter) => (f === "all" ? m.criteria.length : m.criteria.filter((c) => c.status === f).length);

  return (
    <div className="fixed inset-0 z-40 flex justify-end print:hidden" role="dialog" aria-modal="true" aria-label={m.title}>
      <div className="absolute inset-0 bg-slate-900/30 backdrop-blur-[2px]" onClick={onClose} />
      <div className="animate-slide-in relative flex h-full w-full max-w-3xl flex-col bg-white shadow-2xl">
        <div className="border-b border-slate-200 px-6 py-5">
          <div className="flex items-start gap-4">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <OverallPill status={m.overall} />
                <a
                  href={m.url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1 font-mono text-xs text-brand-700 hover:underline"
                >
                  {m.nctId} <ExternalLink className="size-3" />
                </a>
                <span className="text-xs text-slate-500">{phaseLabel(m.phases)} · {m.sponsor}</span>
              </div>
              <h2 className="mt-2 text-lg font-semibold leading-snug text-slate-900">
                {m.acronym ? `${m.acronym}: ` : ""}
                {m.title}
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">{m.summary}</p>
            </div>
            <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="Close">
              <X className="size-5" />
            </button>
          </div>
          {m.interventions.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {m.interventions.map((iv) => (
                <span key={iv} className="rounded-md bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-800">
                  {iv}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {m.missingInformation.length > 0 && m.overall !== "not_eligible" && (
            <div className="mb-5 rounded-xl bg-amber-50 p-4 ring-1 ring-inset ring-amber-600/15">
              <div className="text-sm font-semibold text-amber-900">To confirm eligibility</div>
              <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm text-amber-900">
                {m.missingInformation.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="sticky -top-5 z-10 -mx-6 mb-4 flex flex-wrap gap-1.5 bg-white px-6 py-2">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                onClick={() => setFilter(f.id)}
                className={`rounded-full px-3 py-1 text-xs font-medium ring-1 ring-inset transition ${
                  filter === f.id ? "bg-slate-900 text-white ring-slate-900" : "bg-white text-slate-600 ring-slate-200 hover:bg-slate-50"
                }`}
              >
                {f.label} <span className="ml-0.5 opacity-60">{count(f.id)}</span>
              </button>
            ))}
          </div>

          <CriteriaGroup title="Inclusion criteria" items={inclusion} />
          <CriteriaGroup title="Exclusion criteria" items={exclusion} />
          {!shown.length && <p className="py-6 text-center text-sm text-slate-500">No criteria in this category.</p>}

          {m.sites.length > 0 && (
            <div className="mt-6">
              <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Recruiting sites in Spain</h3>
              <ul className="grid gap-2 sm:grid-cols-2">
                {m.sites.map((s, i) => (
                  <li key={i} className="flex items-start gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm">
                    <Building2 className="mt-0.5 size-4 shrink-0 text-slate-400" />
                    <span>
                      <span className="text-slate-800">{s.facility}</span>
                      {s.city && <span className="text-slate-500"> · {s.city}</span>}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p className="mt-6 text-xs text-slate-400">
            Shortlist reason: {m.triageReason} Criteria are taken from ClinicalTrials.gov; always check the current protocol.
          </p>
        </div>
      </div>
    </div>
  );
}

function CriteriaGroup({ title, items }: { title: string; items: CriterionResult[] }) {
  if (!items.length) return null;
  return (
    <div className="mb-6">
      <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">{title}</h3>
      <ul className="divide-y divide-slate-100 rounded-xl ring-1 ring-slate-200">
        {items.map((c) => (
          <CriterionRow key={c.id} c={c} />
        ))}
      </ul>
    </div>
  );
}

function CriterionRow({ c }: { c: CriterionResult }) {
  const [open, setOpen] = useState(false);
  const long = c.text.length > 220;
  const labelTone =
    c.status === "pass" ? "text-emerald-700" : c.status === "fail" ? "text-rose-700" : c.status === "unknown" ? "text-amber-700" : "text-slate-500";
  return (
    <li className={`flex gap-3 px-4 py-3 ${c.status === "not_applicable" ? "bg-slate-50/60" : ""}`}>
      <CriterionIcon status={c.status} className="mt-0.5 size-[18px] shrink-0" />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <p className={`whitespace-pre-line text-sm ${c.status === "not_applicable" ? "text-slate-500" : "text-slate-800"}`}>
            <span className="mr-1.5 font-mono text-[11px] text-slate-400">{c.id}</span>
            {long && !open ? `${c.text.slice(0, 220)}…` : c.text}
            {long && (
              <button onClick={() => setOpen(!open)} className="ml-1 text-xs font-medium text-brand-700 hover:underline">
                {open ? "less" : "more"}
              </button>
            )}
          </p>
          <span className={`shrink-0 text-xs font-semibold ${labelTone}`}>{criterionLabel(c)}</span>
        </div>
        <p className="mt-1 text-[13px] text-slate-600">
          {c.explanation}
          {c.screeningVisit && (
            <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-500">Screening visit</span>
          )}
        </p>
        {c.evidence && (
          <p className="mt-1.5 flex gap-1.5 rounded-md bg-slate-50 px-2.5 py-1.5 text-xs italic text-slate-600">
            <Quote className="mt-0.5 size-3 shrink-0 text-slate-400" />
            {c.evidence}
          </p>
        )}
      </div>
    </li>
  );
}
