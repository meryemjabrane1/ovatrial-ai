import { structured } from "./llm";
import {
  EXTRACT_SYSTEM,
  SCREEN_SYSTEM,
  SUMMARY_SYSTEM,
  TRIAGE_SYSTEM,
} from "./prompts";
import {
  PatientProfileSchema,
  PatientSummarySchema,
  ScreeningSchema,
  TriageSchema,
  type PatientProfile,
  type PatientSummary,
  type Screening,
  type Triage,
} from "./schemas";
import { loadCatalogue, parseCriteria, trialDigest } from "./trials";
import type {
  Criterion,
  CriterionResult,
  PipelineEvent,
  ShortlistItem,
  Trial,
  TrialMatch,
} from "./types";

export type PatientInput =
  | { kind: "pdf"; name: string; base64: string }
  | { kind: "image"; name: string; mediaType: "image/png" | "image/jpeg" | "image/webp"; base64: string }
  | { kind: "text"; name: string; text: string }
  | { kind: "profile"; name: string; profile: PatientProfile };

/** The four reasoning steps. The live engine uses Claude; the mock engine uses rules. */
export interface MatchingEngine {
  extract(input: PatientInput): Promise<PatientProfile>;
  triage(profile: PatientProfile, trials: Trial[]): Promise<Triage>;
  screen(profile: PatientProfile, trial: Trial, criteria: Criterion[]): Promise<Screening>;
  summarize(profile: PatientProfile, matches: TrialMatch[]): Promise<PatientSummary>;
}

const MAX_SCREEN = Number(process.env.OVATRIAL_MAX_TRIALS ?? 10);
const MIN_SCREEN = 4;
const RELEVANCE_CUTOFF = 40;
const CONCURRENCY = Number(process.env.OVATRIAL_CONCURRENCY ?? 6);

function profileText(p: PatientProfile) {
  return `<patient_profile>\n${JSON.stringify(p, null, 2)}\n</patient_profile>`;
}

export const liveEngine: MatchingEngine = {
  async extract(input) {
    if (input.kind === "profile") return input.profile;
    const instruction = "Extract the structured trial-screening profile from this patient record.";
    if (input.kind === "text") {
      return structured({
        schema: PatientProfileSchema,
        system: EXTRACT_SYSTEM,
        text: `<patient_record name="${input.name}">\n${input.text}\n</patient_record>\n\n${instruction}`,
      });
    }
    return structured({ schema: PatientProfileSchema, system: EXTRACT_SYSTEM, text: instruction, attachment: input });
  },

  async triage(profile, trials) {
    const catalogue = trials.map(trialDigest).join("\n\n");
    return structured({
      schema: TriageSchema,
      system: TRIAGE_SYSTEM,
      text: `${profileText(profile)}\n\n<trial_catalogue count="${trials.length}">\n${catalogue}\n</trial_catalogue>`,
    });
  },

  async screen(profile, trial, criteria) {
    const list = criteria.map((c) => `${c.id} (${c.kind}): ${c.text}`).join("\n");
    return structured({
      schema: ScreeningSchema,
      system: SCREEN_SYSTEM,
      text: [
            profileText(profile),
            `<trial id="${trial.nctId}">`,
            `Title: ${trial.officialTitle}`,
            `Phase: ${trial.phases.join(", ") || "n/a"}`,
            `Interventions: ${trial.interventions.join("; ")}`,
            `Age: ${trial.eligibility.minimumAge ?? "no minimum"} to ${trial.eligibility.maximumAge ?? "no maximum"}; sex: ${trial.eligibility.sex}`,
            `<criteria>\n${list}\n</criteria>`,
            `</trial>`,
          ].join("\n"),
    });
  },

  async summarize(profile, matches) {
    const brief = matches.map((m) => ({
      trial: m.acronym ? `${m.acronym} — ${m.title}` : m.title,
      treatment: m.interventions.join(", "),
      status: m.overall,
      summary: m.summary,
      toCheck: m.missingInformation.slice(0, 4),
      sites: m.sites.slice(0, 3).map((s) => `${s.facility}, ${s.city}`),
    }));
    return structured({
      schema: PatientSummarySchema,
      system: SUMMARY_SYSTEM,
      effort: "low",
      text: `Patient situation: ${profile.currentSituation}\n\nTrials under review:\n${JSON.stringify(brief, null, 2)}`,
    });
  },
};

/** Merges the screener's verdicts with the parsed criteria and scores the trial. */
export function buildMatch(
  trial: Trial,
  item: ShortlistItem,
  criteria: Criterion[],
  screening: Screening,
): TrialMatch {
  const byId = new Map(screening.criteria.map((c) => [c.id, c]));
  const results: CriterionResult[] = criteria.map((c) => {
    const r = byId.get(c.id);
    return {
      ...c,
      status: r?.status ?? "unknown",
      explanation: r?.explanation ?? "Not assessed.",
      evidence: r?.evidence ?? null,
      screeningVisit: r?.screeningVisit ?? false,
    };
  });
  const counts = { pass: 0, fail: 0, unknown: 0, notApplicable: 0 };
  for (const r of results) {
    if (r.status === "pass") counts.pass++;
    else if (r.status === "fail") counts.fail++;
    else if (r.status === "unknown") counts.unknown++;
    else counts.notApplicable++;
  }
  const applicable = counts.pass + counts.fail + counts.unknown;
  const score = applicable ? Math.round((counts.pass / applicable) * 100) : 0;
  // A single failed criterion rules the trial out, whatever the model's summary says.
  const overall = counts.fail > 0 ? "not_eligible" : screening.overall === "not_eligible" ? "needs_information" : screening.overall;
  return {
    nctId: trial.nctId,
    title: trial.title,
    acronym: trial.acronym,
    phases: trial.phases,
    sponsor: trial.sponsor,
    interventions: trial.interventions,
    url: trial.url,
    sites: trial.sites,
    relevance: item.relevance,
    triageReason: item.reason,
    overall,
    score,
    counts,
    summary: screening.summary,
    criteria: results,
    missingInformation: screening.missingInformation,
  };
}

/** Runs async tasks with a concurrency cap and yields results as they finish. */
async function* inParallel<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>) {
  const queue: { value?: R; error?: unknown }[] = [];
  let wake: (() => void) | null = null;
  let next = 0;
  let running = 0;
  const launch = () => {
    while (running < limit && next < items.length) {
      const item = items[next++];
      running++;
      fn(item).then(
        (value) => queue.push({ value }),
        (error) => queue.push({ error }),
      ).finally(() => {
        running--;
        launch();
        wake?.();
      });
    }
  };
  launch();
  let done = 0;
  while (done < items.length) {
    if (!queue.length) await new Promise<void>((r) => (wake = r));
    wake = null;
    while (queue.length) {
      const entry = queue.shift()!;
      done++;
      if (entry.error) throw entry.error;
      yield entry.value as R;
    }
  }
}

export async function* runPipeline(
  input: PatientInput,
  engine: MatchingEngine,
): AsyncGenerator<PipelineEvent> {
  const started = Date.now();
  const catalogue = await loadCatalogue();

  yield { type: "step", step: "read", status: "active", detail: input.name };
  yield { type: "step", step: "read", status: "done", detail: input.name };

  yield { type: "step", step: "extract", status: "active" };
  const profile = await engine.extract(input);
  yield { type: "profile", profile, sourceName: input.name };
  yield { type: "step", step: "extract", status: "done" };

  yield { type: "step", step: "triage", status: "active", detail: `${catalogue.count} recruiting trials` };
  const triage = await engine.triage(profile, catalogue.trials);
  const byId = new Map(catalogue.trials.map((t) => [t.nctId, t]));
  const ranked = triage.trials
    .filter((t) => byId.has(t.nctId))
    .sort((a, b) => b.relevance - a.relevance);
  let picked = ranked.filter((t) => t.relevance >= RELEVANCE_CUTOFF).slice(0, MAX_SCREEN);
  if (picked.length < MIN_SCREEN) picked = ranked.slice(0, MIN_SCREEN);
  const shortlist: ShortlistItem[] = picked.map((t) => ({
    nctId: t.nctId,
    title: byId.get(t.nctId)!.title,
    relevance: t.relevance,
    reason: t.reason,
  }));
  yield { type: "shortlist", considered: catalogue.count, items: shortlist };
  yield { type: "step", step: "triage", status: "done", detail: `${shortlist.length} shortlisted` };

  yield { type: "step", step: "screen", status: "active", detail: `0 of ${shortlist.length} trials` };
  const matches: TrialMatch[] = [];
  let finished = 0;
  // One trial failing (an API hiccup, an unusually long protocol) is reported
  // on its own card and does not stop the rest of the screening.
  for await (const result of inParallel(shortlist, CONCURRENCY, async (item) => {
    const trial = byId.get(item.nctId)!;
    try {
      const criteria = parseCriteria(trial.eligibility.criteria);
      const screening = await engine.screen(profile, trial, criteria);
      return { match: buildMatch(trial, item, criteria, screening) };
    } catch (error) {
      return { item, message: error instanceof Error ? error.message : "Screening failed." };
    }
  })) {
    finished++;
    if (result.match) {
      matches.push(result.match);
      yield { type: "trial", match: result.match };
    } else if (result.item) {
      yield { type: "trialError", nctId: result.item.nctId, title: result.item.title, message: result.message };
    }
    yield { type: "step", step: "screen", status: "active", detail: `${finished} of ${shortlist.length} trials` };
  }
  if (!matches.length) throw new Error("None of the shortlisted trials could be screened. Try again in a moment.");
  yield { type: "step", step: "screen", status: "done", detail: `${matches.length} trials checked` };

  yield { type: "step", step: "summary", status: "active" };
  const order = { eligible: 0, likely_eligible: 1, needs_information: 2, not_eligible: 3 } as const;
  const top = [...matches]
    .filter((m) => m.overall !== "not_eligible")
    .sort((a, b) => order[a.overall] - order[b.overall] || b.score - a.score)
    .slice(0, 3);
  const summary = await engine.summarize(profile, top);
  yield { type: "patientSummary", summary };
  yield { type: "step", step: "summary", status: "done" };

  yield { type: "done", elapsedMs: Date.now() - started };
}
