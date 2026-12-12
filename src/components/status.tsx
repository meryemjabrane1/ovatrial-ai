import { CircleCheck, CircleHelp, CircleMinus, CircleX } from "lucide-react";
import type { CriterionResult, CriterionStatus, OverallStatus } from "@/lib/types";

export const OVERALL: Record<
  OverallStatus,
  { label: string; short: string; pill: string; dot: string; bar: string; rank: number }
> = {
  eligible: {
    label: "Eligible",
    short: "Eligible",
    pill: "bg-emerald-50 text-emerald-800 ring-emerald-600/20",
    dot: "bg-emerald-500",
    bar: "bg-emerald-500",
    rank: 0,
  },
  likely_eligible: {
    label: "Likely eligible",
    short: "Likely",
    pill: "bg-brand-50 text-brand-800 ring-brand-600/25",
    dot: "bg-brand-500",
    bar: "bg-brand-500",
    rank: 1,
  },
  needs_information: {
    label: "Needs information",
    short: "Needs info",
    pill: "bg-amber-50 text-amber-800 ring-amber-600/25",
    dot: "bg-amber-500",
    bar: "bg-amber-400",
    rank: 2,
  },
  not_eligible: {
    label: "Not eligible",
    short: "Excluded",
    pill: "bg-rose-50 text-rose-800 ring-rose-600/20",
    dot: "bg-rose-500",
    bar: "bg-rose-400",
    rank: 3,
  },
};

export function OverallPill({ status }: { status: OverallStatus }) {
  const s = OVERALL[status];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${s.pill}`}>
      <span className={`size-1.5 rounded-full ${s.dot}`} />
      {s.label}
    </span>
  );
}

export function criterionLabel(c: Pick<CriterionResult, "kind" | "status">) {
  const inc = c.kind === "inclusion";
  switch (c.status) {
    case "pass":
      return inc ? "Met" : "Not present";
    case "fail":
      return inc ? "Not met" : "Present";
    case "unknown":
      return "Unknown";
    default:
      return "Not applicable";
  }
}

export function CriterionIcon({ status, className = "size-4" }: { status: CriterionStatus; className?: string }) {
  switch (status) {
    case "pass":
      return <CircleCheck className={`${className} text-emerald-600`} aria-label="Pass" />;
    case "fail":
      return <CircleX className={`${className} text-rose-600`} aria-label="Fail" />;
    case "unknown":
      return <CircleHelp className={`${className} text-amber-500`} aria-label="Unknown" />;
    default:
      return <CircleMinus className={`${className} text-slate-400`} aria-label="Not applicable" />;
  }
}

export function sortMatches<T extends { overall: OverallStatus; score: number; relevance: number }>(list: T[]) {
  return [...list].sort(
    (a, b) => OVERALL[a.overall].rank - OVERALL[b.overall].rank || b.score - a.score || b.relevance - a.relevance,
  );
}

export function phaseLabel(phases: string[]) {
  if (!phases.length) return "Phase n/a";
  return phases
    .map((p) => p.replace("EARLY_PHASE1", "Early phase 1").replace("PHASE", "Phase ").replace("NA", "n/a"))
    .join(" / ");
}
