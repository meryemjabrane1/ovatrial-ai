import type { PatientProfile } from "./schemas";

export interface SamplePatient {
  id: string;
  file: string;
  name: string;
  tagline: string;
  tags: string[];
  /**
   * Hand-written structured version of the synthetic record. Only the offline
   * mock engine uses it; live analysis always reads the document itself.
   */
  profile: PatientProfile;
}

export const SAMPLES: SamplePatient[] = [
  {
    id: "patient-a",
    file: "patient-a.pdf",
    name: "Patient A",
    tagline: "Platinum-resistant relapse after 2 lines",
    tags: ["FRα high", "CCNE1 amp", "BRCA wt"],
    profile: {
      patientLabel: "62-year-old woman with platinum-resistant recurrent HGSOC",
      age: 62,
      sex: "female",
      histology: "High-grade serous carcinoma of the ovary",
      figoStageAtDiagnosis: "IIIC",
      diagnosisDate: "June 2024",
      platinumStatus: "platinum-resistant",
      platinumFreeIntervalMonths: 4.8,
      priorLinesOfTherapy: 2,
      priorTherapies: [
        { regimen: "Carboplatin + paclitaxel + bevacizumab, then bevacizumab maintenance", setting: "First line after primary debulking (R0)", outcome: "Relapse 14 months after last platinum" },
        { regimen: "Carboplatin + pegylated liposomal doxorubicin", setting: "Second line", outcome: "Partial response; progression 4.8 months after last platinum" },
      ],
      priorParpInhibitor: "no",
      priorBevacizumab: "yes",
      biomarkers: [
        { name: "Germline BRCA1/2", result: "No pathogenic variant" },
        { name: "Somatic BRCA1/2", result: "Wild-type" },
        { name: "HRD", result: "Negative (GIS 22)" },
        { name: "FRα (FOLR1)", result: "High: 85% of tumour cells 2+/3+" },
        { name: "CCNE1", result: "Amplified (copy number 9)" },
        { name: "TP53", result: "R273H mutation" },
        { name: "HER2", result: "IHC 1+" },
        { name: "PD-L1", result: "CPS 3" },
      ],
      ecog: 1,
      measurableDisease: "yes",
      brainMetastases: "unknown",
      labs: [
        { name: "Neutrophils", value: "3.1 x10^9/L" },
        { name: "Platelets", value: "210 x10^9/L" },
        { name: "Creatinine clearance", value: "82 mL/min" },
        { name: "CA-125", value: "412 U/mL" },
      ],
      comorbidities: ["Grade 1 peripheral neuropathy", "Controlled hypertension"],
      currentSituation: "Second relapse on CT (20 Nov 2026), platinum-resistant, measurable peritoneal disease; tumour board recommends trial screening.",
      evidence: [
        { field: "platinumStatus", quote: "progression 4.8 months after the last platinum dose" },
        { field: "biomarkers", quote: "85% of tumour cells with moderate-to-strong (2+/3+) membrane staining. FR-alpha HIGH." },
        { field: "ecog", quote: "ECOG performance status 1" },
      ],
      missingKeyData: ["Brain imaging"],
    },
  },
  {
    id: "patient-b",
    file: "patient-b.pdf",
    name: "Patient B",
    tagline: "Platinum-sensitive relapse on olaparib",
    tags: ["gBRCA1", "HRD+", "post-PARPi"],
    profile: {
      patientLabel: "54-year-old woman with platinum-sensitive recurrent HGSOC, gBRCA1",
      age: 54,
      sex: "female",
      histology: "High-grade serous carcinoma (tubo-ovarian)",
      figoStageAtDiagnosis: "IVA",
      diagnosisDate: "March 2023",
      platinumStatus: "platinum-sensitive",
      platinumFreeIntervalMonths: 39,
      priorLinesOfTherapy: 1,
      priorTherapies: [
        { regimen: "Neoadjuvant carboplatin + paclitaxel, interval debulking (R0), olaparib maintenance", setting: "First line", outcome: "Progression on olaparib after 38 months" },
      ],
      priorParpInhibitor: "yes",
      priorBevacizumab: "no",
      biomarkers: [
        { name: "Germline BRCA1", result: "Pathogenic variant c.68_69delAG" },
        { name: "HRD", result: "Positive (GIS 58)" },
        { name: "FRα (FOLR1)", result: "Low: 30% of tumour cells 2+" },
        { name: "HER2", result: "IHC 0" },
      ],
      ecog: 0,
      measurableDisease: "yes",
      brainMetastases: "unknown",
      labs: [
        { name: "Neutrophils", value: "2.4 x10^9/L" },
        { name: "Platelets", value: "165 x10^9/L" },
      ],
      comorbidities: ["Gastric ulcer bleed in 2019, resolved"],
      currentSituation: "Platinum-sensitive relapse (39 months) on olaparib maintenance; measurable pelvic and nodal disease.",
      evidence: [
        { field: "platinumStatus", quote: "Time since last platinum dose: 39 months, so the relapse is PLATINUM-SENSITIVE." },
        { field: "priorParpInhibitor", quote: "Progression ON PARP inhibitor maintenance after 38 months of olaparib." },
      ],
      missingKeyData: ["Brain imaging"],
    },
  },
  {
    id: "patient-c",
    file: "patient-c.pdf",
    name: "Patient C",
    tagline: "Referral letter with gaps",
    tags: ["3 prior lines", "BRCA pending", "dates missing"],
    profile: {
      patientLabel: "67-year-old woman with recurrent serous ovarian cancer",
      age: 67,
      sex: "female",
      histology: "Serous ovarian carcinoma (grade not stated)",
      figoStageAtDiagnosis: null,
      diagnosisDate: "2021",
      platinumStatus: "unknown",
      platinumFreeIntervalMonths: null,
      priorLinesOfTherapy: 3,
      priorTherapies: [
        { regimen: "Surgery followed by chemotherapy", setting: "First line", outcome: null },
        { regimen: "Platinum-based chemotherapy (more than once)", setting: "Later lines", outcome: null },
      ],
      priorParpInhibitor: "unknown",
      priorBevacizumab: "unknown",
      biomarkers: [{ name: "BRCA", result: "Pending" }],
      ecog: null,
      measurableDisease: "unknown",
      brainMetastases: "unknown",
      labs: [],
      comorbidities: ["Type 2 diabetes", "Deep vein thrombosis two years ago"],
      currentSituation: "Progression on CT with peritoneal nodules and ascites; full treatment history awaited.",
      evidence: [{ field: "priorLinesOfTherapy", quote: "has received three lines of treatment in total" }],
      missingKeyData: ["Tumour grade", "Date of last platinum dose", "ECOG", "BRCA result", "Measurable disease", "Laboratory values"],
    },
  },
];

export function findSample(fileName: string) {
  const base = fileName.toLowerCase().replace(/\.(pdf|txt|md|docx)$/, "");
  return SAMPLES.find((s) => s.id === base);
}
