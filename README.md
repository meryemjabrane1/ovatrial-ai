# OvaTrial AI — demo

AI-assisted clinical trial matching for recurrent or treatment-resistant high-grade serous ovarian cancer (HGSOC).
Research prototype for the M5 Clinical Informatics Innovation pitch (Team 2). **Not for clinical use. Synthetic or fully de-identified data only.**

A clinician drops a patient file (PDF, Word, text or a scanned image) and the app:

1. **Reads the record:** PDF text is extracted locally, Word files are converted to text, and images go to a vision-capable model.
2. **Builds the HGSOC profile:** platinum status and platinum-free interval, prior lines, PARP inhibitor and bevacizumab history, biomarkers (BRCA, HRD, FRα, CCNE1, …), ECOG, measurable disease. Each key fact links to a verbatim quote from the record.
3. **Shortlists trials:** scores every recruiting ovarian cancer trial in Spain from ClinicalTrials.gov (75 on 12 Dec 2026) and keeps the most relevant (up to 10).
4. **Checks eligibility criteria:** splits each trial's eligibility text into numbered inclusion and exclusion criteria, labelled by cohort. Each criterion is judged pass, fail, unknown or not applicable, with an explanation and evidence. Any failed criterion excludes the trial.
5. **Ranks and explains:** ranks the trials, builds a combined "information to collect" checklist, and writes a plain-language summary for the patient.

The clinician can **correct the extracted profile** and re-run the matching (human in the loop).

## Run it

```bash
npm install
cp .env.example .env.local     # then add DEEPSEEK_API_KEY (or ANTHROPIC_API_KEY)
npm run dev                    # http://localhost:3000
```

Without an API key the app still runs. Sample patients replay a recorded AI run if one exists (see below). Otherwise they use an offline keyword-rule engine, and the app labels it as such.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run fetch-trials` | Refreshes `data/trials.json` from the ClinicalTrials.gov API (recruiting, ovarian cancer, sites in Spain). |
| `npm run sample-pdfs` | Renders `data/patients/*.txt` (synthetic records) into `public/samples/*.pdf`. |
| `npm run record-demos` | Runs the live pipeline on the three sample patients and saves each run to `data/demo/`. Needs an API key. Recordings made with `deepseek-flash` on 13 Dec 2026 are included. |

## Pitch-day checklist

1. Recordings of the three sample patients are already in `data/demo/`. Re-record with `npm run record-demos` if you change the prompts (about 2–3 minutes per patient).
2. Set `DEMO_REPLAY=1` in `.env.local`. The sample patients then replay their recorded AI analysis in about 25 seconds, so the demo doesn't depend on the venue's network. The timer shows the original run time when it finishes.
3. Dropping your own file still runs live when a key is set.

## Deploy on Vercel

GitHub Pages only serves static files, and this app needs a server (the `/api/analyze` route), so it is deployed on [Vercel](https://vercel.com). Vercel redeploys on every push to `main`. Pull requests get their own preview link.

1. Sign up at vercel.com with your GitHub account. The free Hobby plan is enough.
2. **Add New → Project**, import this repository and keep the detected Next.js settings.
3. Add the environment variables below, then click **Deploy**.

| Variable | Public demo (anyone with the link) | Jury and team only |
| --- | --- | --- |
| `DEMO_REPLAY` | `1` | `1` |
| `DEEPSEEK_API_KEY` | leave unset | your key |

- **Public demo:** the three sample patients replay their recorded analyses. Uploading a file shows a message that live analysis needs a key.
- **With a key:** anyone who has the link can run live analyses on your DeepSeek balance, and could upload real records, which would be sent to DeepSeek. Share that link only with people you trust. DeepSeek is prepaid, so spending can't go beyond the balance you load.

Limits on the free plan: a request can run for up to 5 minutes (a live analysis takes 2–3), and uploads are capped at 4.5 MB, so the app accepts files up to 4 MB. Environment variables changed after a deploy apply from the next deployment (**Deployments → Redeploy**).

## Architecture

```
src/app/page.tsx              landing page + analysis view (server shell)
src/app/api/analyze/route.ts  streams pipeline events as NDJSON (live, replay or mock engine)
src/lib/pipeline.ts           orchestration: extract → triage → screen (6 in parallel) → summarise
src/lib/prompts.ts            the four prompts
src/lib/schemas.ts            Zod schemas used as structured outputs
src/lib/trials.ts             trial catalogue + eligibility-criteria parser
src/lib/mock-engine.ts        offline keyword-rule fallback (no AI)
src/components/               clinician interface
```

## Model providers

The app uses DeepSeek when `DEEPSEEK_API_KEY` is set, and Anthropic when `ANTHROPIC_API_KEY` is set. `OVATRIAL_PROVIDER` forces one or the other.

- **DeepSeek** (default `deepseek-flash`, with its built-in reasoning on). JSON mode does not enforce a schema, so the schema goes in the prompt, every reply is validated with Zod, and an invalid reply gets one corrective retry. `OVATRIAL_MODEL=deepseek-v4-pro` is stronger but much slower, and it cannot read images, so image uploads always use `deepseek-flash`.
- **Anthropic** (default `claude-opus-5-5`): native PDF input, schema-enforced structured outputs, server-side refusal fallbacks.

Each patient analysis makes about 13 API calls, and up to 6 trials are screened in parallel. If a single trial fails to screen, it is shown as "review manually" and the rest of the run continues.

**Data protection:** DeepSeek processes requests on servers in China. Never send real patient data. A clinical deployment would need an EU-hosted model or an on-premises one, plus a data processing agreement. Expect this question from the jury.
