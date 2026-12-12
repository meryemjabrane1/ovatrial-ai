import type {
  CriterionStatus,
  OverallStatus,
  PatientProfile,
  PatientSummary,
} from "./schemas";

export type { CriterionStatus, OverallStatus, PatientProfile, PatientSummary };

export interface Trial {
  nctId: string;
  title: string;
  officialTitle: string;
  acronym: string | null;
  phases: string[];
  status: string;
  lastUpdate: string | null;
  sponsor: string;
  conditions: string[];
  interventions: string[];
  briefSummary: string;
  eligibility: {
    criteria: string;
    minimumAge: string | null;
    maximumAge: string | null;
    sex: string;
  };
  sites: { facility: string; city: string }[];
  url: string;
}

export interface TrialCatalogue {
  source: string;
  fetchedAt: string;
  count: number;
  trials: Trial[];
}

export interface Criterion {
  id: string;
  kind: "inclusion" | "exclusion";
  text: string;
}

export interface CriterionResult extends Criterion {
  status: CriterionStatus;
  explanation: string;
  evidence: string | null;
  screeningVisit: boolean;
}

export interface TrialMatch {
  nctId: string;
  title: string;
  acronym: string | null;
  phases: string[];
  sponsor: string;
  interventions: string[];
  url: string;
  sites: { facility: string; city: string }[];
  relevance: number;
  triageReason: string;
  overall: OverallStatus;
  /** Share of applicable criteria that pass, 0–100. */
  score: number;
  counts: { pass: number; fail: number; unknown: number; notApplicable: number };
  summary: string;
  criteria: CriterionResult[];
  missingInformation: string[];
}

export interface ShortlistItem {
  nctId: string;
  title: string;
  relevance: number;
  reason: string;
}

export type StepId = "read" | "extract" | "triage" | "screen" | "summary";

export type Engine = "live" | "replay" | "mock";

export type PipelineEvent =
  | { type: "engine"; engine: Engine; note: string }
  | { type: "step"; step: StepId; status: "active" | "done"; detail?: string }
  | { type: "profile"; profile: PatientProfile; sourceName: string }
  | { type: "shortlist"; considered: number; items: ShortlistItem[] }
  | { type: "trial"; match: TrialMatch }
  | { type: "trialError"; nctId: string; title: string; message: string }
  | { type: "patientSummary"; summary: PatientSummary }
  | { type: "done"; elapsedMs: number }
  | { type: "error"; message: string };
