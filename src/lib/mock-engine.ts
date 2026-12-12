import type { MatchingEngine } from "./pipeline";
import { findSample } from "./samples";
import type { CriterionStatus, PatientProfile, Screening } from "./schemas";
import type { Criterion } from "./types";

/**
 * Offline fallback for working on the interface without an API key. It uses
 * keyword rules, not AI, and the interface labels its results as such.
 */
export const mockEngine: MatchingEngine = {
  async extract(input) {
    if (input.kind === "profile") return input.profile;
    await wait(900);
    const sample = findSample(input.name);
    if (!sample) {
      throw new Error(
        "Live AI analysis needs an API key. Add DEEPSEEK_API_KEY (or ANTHROPIC_API_KEY) to .env.local, or try one of the sample patients.",
      );
    }
    return sample.profile;
  },

  async triage(profile, trials) {
    await wait(1200);
    return {
      trials: trials.map((t) => {
        const text = `${t.title} ${t.officialTitle} ${t.conditions.join(" ")}`.toLowerCase();
        let score = 25;
        const reasons: string[] = [];
        if (/ovar|fallopian|peritoneal/.test(text)) score += 25;
        if (/recurren|relaps|platinum/.test(text)) { score += 15; reasons.push("recurrent setting"); }
        const resistant = profile.platinumStatus === "platinum-resistant";
        const sensitive = profile.platinumStatus === "platinum-sensitive";
        if (/platinum[- ]resistant/.test(text)) {
          score += resistant ? 25 : sensitive && !/platinum[- ]sensitive/.test(text) ? -30 : 0;
          reasons.push("platinum-resistant population");
        }
        if (/platinum[- ]sensitive/.test(text)) {
          score += sensitive ? 25 : resistant && !/platinum[- ]resistant/.test(text) ? -30 : 0;
          reasons.push("platinum-sensitive population");
        }
        if (/low[- ]grade|clear cell|mucinous|newly diagnosed|first[- ]line|front[- ]line|neoadjuvant/.test(text)) {
          score -= 45;
          reasons.push("different disease setting");
        }
        return {
          nctId: t.nctId,
          relevance: Math.max(0, Math.min(100, score)),
          reason: `Keyword match: ${reasons.join(", ") || "general solid tumour or ovarian study"}.`,
        };
      }),
    };
  },

  async screen(profile, _trial, criteria) {
    await wait(700 + Math.random() * 1500);
    const results = criteria.map((c) => ({ id: c.id, ...judge(profile, c) }));
    const fail = results.some((r) => r.status === "fail");
    const unknown = results.filter((r) => r.status === "unknown" && !r.screeningVisit).length;
    const overall: Screening["overall"] = fail ? "not_eligible" : unknown === 0 ? "likely_eligible" : "needs_information";
    return {
      criteria: results,
      overall,
      summary: "Keyword rules only (offline mock engine). Add an API key for a real criterion-by-criterion assessment.",
      missingInformation: unknown ? [`${unknown} criteria could not be checked by keyword rules`] : [],
    };
  },

  async summarize(profile) {
    await wait(600);
    return {
      headline: "Offline preview: the patient summary is written by the AI engine",
      paragraphs: [
        `This preview ran without an API key, so the matching used simple keyword rules. ${profile.currentSituation}`,
        "With an API key, this section explains the most promising trials in plain language for the patient and family.",
      ],
      questionsForDoctor: ["Which of these trials do you think fits me best?", "What tests are still needed before I can join?"],
    };
  },
};

function judge(p: PatientProfile, c: Criterion): {
  status: CriterionStatus;
  explanation: string;
  evidence: string | null;
  screeningVisit: boolean;
} {
  const t = c.text.toLowerCase();
  const incl = c.kind === "inclusion";
  const r = (status: CriterionStatus, explanation: string, screeningVisit = false) => ({ status, explanation, evidence: null, screeningVisit });

  if (/consent|contracep|pregnan|breast[- ]?feeding|willing|comply|tissue|tumou?r sample/.test(t)) {
    return r("unknown", "Confirmed at the screening visit.", true);
  }
  if (/ecog/.test(t) && p.ecog != null) {
    const max = /0[- ]?(?:to|or|-|–)\s*2|≤\s*2|0, 1,? or 2/.test(t) ? 2 : 1;
    return r(p.ecog <= max ? "pass" : "fail", `ECOG ${p.ecog} (limit ${max}).`);
  }
  if (incl && /recist|measurable/.test(t)) {
    if (p.measurableDisease === "yes") return r("pass", "Measurable disease documented.");
    if (p.measurableDisease === "no") return r("fail", "No measurable disease.");
  }
  if (incl && /platinum[- ]resistant/.test(t) && !/platinum[- ]sensitive/.test(t)) {
    if (p.platinumStatus === "platinum-resistant") return r("pass", "Platinum-resistant disease.");
    if (p.platinumStatus === "platinum-sensitive") return r("not_applicable", "Applies to platinum-resistant patients.");
  }
  if (incl && /platinum[- ]sensitive/.test(t) && !/platinum[- ]resistant/.test(t)) {
    if (p.platinumStatus === "platinum-sensitive") return r("pass", "Platinum-sensitive disease.");
    if (p.platinumStatus === "platinum-resistant") return r("not_applicable", "Applies to platinum-sensitive patients.");
  }
  if (incl && /high[- ]grade serous/.test(t) && /high[- ]grade serous/i.test(p.histology)) {
    return r("pass", "High-grade serous histology.");
  }
  if (incl && /low[- ]grade serous/.test(t) && !/high[- ]grade/.test(t)) {
    return r(/low[- ]grade/i.test(p.histology) ? "pass" : "fail", "Requires low-grade serous histology.");
  }
  if (!incl && /(brain|cns|central nervous system).{0,40}metasta/.test(t) && p.brainMetastases === "no") {
    return r("pass", "No brain metastases documented.");
  }
  if (/female|women/.test(t) && t.length < 80 && p.sex === "female") return r("pass", "Female patient.");
  return r("unknown", "Not covered by the offline keyword rules.");
}

function wait(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}
