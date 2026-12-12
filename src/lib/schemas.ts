import { z } from "zod";

const triState = z.enum(["yes", "no", "unknown"]);

/** Structured patient profile extracted from the clinical record. */
export const PatientProfileSchema = z.object({
  patientLabel: z
    .string()
    .describe("Short anonymised label, e.g. '61-year-old woman with recurrent HGSOC'"),
  age: z.number().nullable(),
  sex: z.string(),
  histology: z.string().describe("Tumour histology as written, e.g. high-grade serous carcinoma"),
  figoStageAtDiagnosis: z.string().nullable(),
  diagnosisDate: z.string().nullable(),
  platinumStatus: z.enum([
    "platinum-sensitive",
    "platinum-resistant",
    "platinum-refractory",
    "unknown",
  ]),
  platinumFreeIntervalMonths: z
    .number()
    .nullable()
    .describe("Months from last platinum dose to progression"),
  priorLinesOfTherapy: z.number().nullable().describe("Number of prior systemic lines"),
  priorTherapies: z.array(
    z.object({
      regimen: z.string(),
      setting: z.string().describe("e.g. first-line adjuvant, maintenance, second-line"),
      outcome: z.string().nullable(),
    }),
  ),
  priorParpInhibitor: triState,
  priorBevacizumab: triState,
  biomarkers: z.array(
    z.object({
      name: z.string().describe("e.g. BRCA1, BRCA2, HRD, FRα, HER2, PD-L1, CCNE1"),
      result: z.string(),
    }),
  ),
  ecog: z.number().nullable(),
  measurableDisease: triState.describe("Measurable disease per RECIST 1.1"),
  brainMetastases: triState,
  labs: z.array(z.object({ name: z.string(), value: z.string() })),
  comorbidities: z.array(z.string()),
  currentSituation: z.string().describe("One or two sentences on the current clinical situation"),
  evidence: z
    .array(z.object({ field: z.string(), quote: z.string() }))
    .describe("Verbatim quotes from the record supporting the key fields"),
  missingKeyData: z
    .array(z.string())
    .describe("Data points relevant to trial eligibility that the record does not contain"),
});
export type PatientProfile = z.infer<typeof PatientProfileSchema>;

/** First-pass relevance of every trial in the catalogue. */
export const TriageSchema = z.object({
  trials: z.array(
    z.object({
      nctId: z.string(),
      relevance: z.number().describe("0 to 100"),
      reason: z.string().describe("One short sentence"),
    }),
  ),
});
export type Triage = z.infer<typeof TriageSchema>;

export const CriterionStatus = z.enum(["pass", "fail", "unknown", "not_applicable"]);
export type CriterionStatus = z.infer<typeof CriterionStatus>;

export const OverallStatus = z.enum([
  "eligible",
  "likely_eligible",
  "needs_information",
  "not_eligible",
]);
export type OverallStatus = z.infer<typeof OverallStatus>;

/** Criterion-by-criterion screening of one trial. */
export const ScreeningSchema = z.object({
  criteria: z.array(
    z.object({
      id: z.string().describe("The criterion id given in the prompt, e.g. I3 or E7"),
      status: CriterionStatus,
      explanation: z.string().describe("One sentence"),
      evidence: z
        .string()
        .nullable()
        .describe("Verbatim quote from the patient record, or null"),
      screeningVisit: z
        .boolean()
        .describe("True if this is routinely confirmed at the screening visit (consent, contraception, organ function on fresh labs)"),
    }),
  ),
  overall: OverallStatus,
  summary: z.string().describe("Two sentences for the oncologist"),
  missingInformation: z.array(z.string()),
});
export type Screening = z.infer<typeof ScreeningSchema>;

export const PatientSummarySchema = z.object({
  headline: z.string(),
  paragraphs: z.array(z.string()),
  questionsForDoctor: z.array(z.string()),
});
export type PatientSummary = z.infer<typeof PatientSummarySchema>;
