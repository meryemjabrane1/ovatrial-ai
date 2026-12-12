// Runs the live AI pipeline on each sample patient and saves the event stream
// to data/demo/<id>.json. The app replays these recordings when it has no API
// key, or always when DEMO_REPLAY=1, so the pitch never depends on the network.
// Run with: npm run record-demos [patient-a patient-b ...]
import { writeFile } from "node:fs/promises";
import { recordingPath, type Recording } from "../src/lib/demo";
import { inputFromSample } from "../src/lib/inputs";
import { hasCredentials, modelName } from "../src/lib/llm";
import { liveEngine, runPipeline } from "../src/lib/pipeline";
import { SAMPLES } from "../src/lib/samples";

if (!hasCredentials()) {
  console.error("Set DEEPSEEK_API_KEY or ANTHROPIC_API_KEY in .env.local first.");
  process.exit(1);
}

async function main() {
const wanted = process.argv.slice(2);
for (const sample of SAMPLES.filter((s) => !wanted.length || wanted.includes(s.id))) {
  console.log(`\n▶ ${sample.name} (${sample.file})`);
  const started = Date.now();
  const events: Recording["events"] = [];
  for await (const event of runPipeline(await inputFromSample(sample.id), liveEngine)) {
    events.push({ t: Date.now() - started, event });
    if (event.type === "step") console.log(`  ${event.step} ${event.status} ${event.detail ?? ""}`);
    if (event.type === "trial") console.log(`  • ${event.match.nctId} ${event.match.overall} (${event.match.score}%)`);
  }
  const rec: Recording = { sampleId: sample.id, recordedAt: new Date().toISOString(), model: modelName(), events };
  await writeFile(recordingPath(sample.id), JSON.stringify(rec, null, 2));
  console.log(`  saved ${recordingPath(sample.id)} in ${((Date.now() - started) / 1000).toFixed(0)} s`);
}
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
