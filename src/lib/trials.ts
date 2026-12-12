import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Criterion, Trial, TrialCatalogue } from "./types";

let cache: TrialCatalogue | null = null;

export async function loadCatalogue(): Promise<TrialCatalogue> {
  if (!cache) {
    const file = path.join(process.cwd(), "data", "trials.json");
    cache = JSON.parse(await readFile(file, "utf8")) as TrialCatalogue;
  }
  return cache;
}

const BULLET = /^(\s*)(?:[*•\-–]|\d+[.)]|[a-z][.)])\s+(.*)$/i;

/**
 * Splits a ClinicalTrials.gov eligibility block into numbered inclusion (I1…)
 * and exclusion (E1…) criteria. Sub-bullets are folded into their parent so
 * each criterion stays self-contained for screening.
 */
export function parseCriteria(text: string): Criterion[] {
  const lines = text.replace(/\r/g, "").split("\n");
  let section: "inclusion" | "exclusion" | null = null;
  const items: { kind: "inclusion" | "exclusion"; parts: string[] }[] = [];
  let baseIndent: number | null = null;
  // Cohort sub-headings such as "Part A:" or "Cohort 2:" are carried as a
  // prefix so the screener can tell which cohort a criterion belongs to.
  let cohort: string | null = null;
  const withCohort = (s: string) => (cohort ? `[${cohort}] ${s}` : s);

  for (const raw of lines) {
    const line = raw.replace(/\s+$/, "").replace(/^(\s*)\\([-*])/, "$1$2");
    if (!line.trim()) continue;
    const header = line.trim().toLowerCase();
    const shortLine = header.replace(/^[*•\-–]\s*/, "").length <= 45;
    if (/^(key\s+)?inclusion criteria/.test(header) || (shortLine && /\binclusion criteria\b/.test(header))) {
      section = "inclusion";
      baseIndent = null;
      cohort = null;
      continue;
    }
    if (/^(key\s+)?exclusion criteria/.test(header) || (shortLine && /\bexclusion criteria\b/.test(header))) {
      section = "exclusion";
      baseIndent = null;
      cohort = null;
      continue;
    }
    const kind = section ?? "inclusion";
    const m = line.match(BULLET);
    const body = (m ? m[2] : line).trim();
    if (isCohortHeading(body)) {
      cohort = body.replace(/:$/, "").trim();
      continue;
    }
    // Short section labels such as "Core:" or "Medical Conditions:" carry no criterion.
    if (body.endsWith(":") && body.length <= 32) continue;
    if (m) {
      const indent = m[1].length;
      if (baseIndent === null) baseIndent = indent;
      if (indent <= baseIndent) {
        items.push({ kind, parts: [withCohort(m[2].trim())] });
        continue;
      }
      const last = items[items.length - 1];
      if (last && last.kind === kind) last.parts.push(`• ${m[2].trim()}`);
      else items.push({ kind, parts: [withCohort(m[2].trim())] });
      continue;
    }
    const last = items[items.length - 1];
    if (last && last.kind === kind) last.parts.push(line.trim());
    else items.push({ kind, parts: [withCohort(line.trim())] });
  }

  let i = 0;
  let e = 0;
  return items
    .map((it) => ({ kind: it.kind, text: it.parts.join("\n").trim() }))
    .filter((it) => it.text.length > 2)
    .map((it) => ({
      id: it.kind === "inclusion" ? `I${++i}` : `E${++e}`,
      kind: it.kind,
      text: it.text,
    }));
}

function isCohortHeading(s: string): boolean {
  const cohortWords = /\b(parts?|cohorts?|arms?|groups?|sub-?protocols?|substud(y|ies)|modules?)\b/i;
  // "Both Cohorts" style labels without a colon
  if (!s.endsWith(":")) return s.length <= 30 && s.split(/\s+/).length <= 4 && !/[.;]/.test(s) && cohortWords.test(s);
  if (s.length > 70) return false;
  return (
    /^(stage|phase\s+\d|dose|expansion|all\s+(participants|patients))\b/i.test(s) ||
    (s.length <= 50 && cohortWords.test(s))
  );
}

/** Compact one-paragraph view of a trial for the triage prompt. */
export function trialDigest(t: Trial): string {
  const summary = t.briefSummary.replace(/\s+/g, " ").slice(0, 420);
  return [
    `${t.nctId} | ${t.title}`,
    `Phase: ${t.phases.join(", ") || "n/a"} | Conditions: ${t.conditions.join("; ")}`,
    `Interventions: ${t.interventions.join("; ") || "n/a"}`,
    `Summary: ${summary}`,
  ].join("\n");
}
