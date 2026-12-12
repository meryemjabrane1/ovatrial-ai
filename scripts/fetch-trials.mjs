// Downloads recruiting ovarian cancer trials with at least one site in Spain
// from the public ClinicalTrials.gov API (v2) and saves a compact copy to
// data/trials.json. Run with: npm run fetch-trials
import { writeFile } from "node:fs/promises";

const COUNTRY = process.env.TRIALS_COUNTRY ?? "Spain";
const BASE = "https://clinicaltrials.gov/api/v2/studies";

async function fetchAll() {
  const studies = [];
  let pageToken;
  do {
    const params = new URLSearchParams({
      "query.cond": "ovarian cancer",
      "query.locn": COUNTRY,
      "filter.overallStatus": "RECRUITING",
      pageSize: "100",
      format: "json",
    });
    if (pageToken) params.set("pageToken", pageToken);
    const res = await fetch(`${BASE}?${params}`);
    if (!res.ok) throw new Error(`ClinicalTrials.gov returned ${res.status}`);
    const page = await res.json();
    studies.push(...page.studies);
    pageToken = page.nextPageToken;
  } while (pageToken);
  return studies;
}

function compact(study) {
  const p = study.protocolSection;
  const id = p.identificationModule;
  const elig = p.eligibilityModule ?? {};
  const locations = p.contactsLocationsModule?.locations ?? [];
  const sites = locations
    .filter((l) => l.country === COUNTRY)
    .map((l) => ({ facility: l.facility ?? "Unknown site", city: l.city ?? "" }));
  return {
    nctId: id.nctId,
    title: id.briefTitle,
    officialTitle: id.officialTitle ?? id.briefTitle,
    acronym: id.acronym ?? null,
    phases: p.designModule?.phases ?? [],
    status: p.statusModule?.overallStatus,
    lastUpdate: p.statusModule?.lastUpdatePostDateStruct?.date ?? null,
    sponsor: p.sponsorCollaboratorsModule?.leadSponsor?.name ?? "",
    conditions: p.conditionsModule?.conditions ?? [],
    interventions: (p.armsInterventionsModule?.interventions ?? []).map((i) => i.name),
    briefSummary: (p.descriptionModule?.briefSummary ?? "").trim(),
    eligibility: {
      criteria: elig.eligibilityCriteria ?? "",
      minimumAge: elig.minimumAge ?? null,
      maximumAge: elig.maximumAge ?? null,
      sex: elig.sex ?? "ALL",
    },
    sites,
    url: `https://clinicaltrials.gov/study/${id.nctId}`,
  };
}

const studies = await fetchAll();
const trials = studies.map(compact).filter((t) => t.eligibility.criteria);
const out = {
  source: "ClinicalTrials.gov API v2",
  query: { condition: "ovarian cancer", country: COUNTRY, status: "RECRUITING" },
  fetchedAt: new Date().toISOString(),
  count: trials.length,
  trials,
};
await writeFile(new URL("../data/trials.json", import.meta.url), JSON.stringify(out, null, 2));
console.log(`Saved ${trials.length} recruiting ovarian cancer trials with sites in ${COUNTRY}.`);
