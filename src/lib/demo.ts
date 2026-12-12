import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { PipelineEvent } from "./types";

export interface Recording {
  sampleId: string;
  recordedAt: string;
  model: string;
  events: { t: number; event: PipelineEvent }[];
}

export function recordingPath(sampleId: string) {
  return path.join(process.cwd(), "data", "demo", `${sampleId}.json`);
}

export function hasRecording(sampleId: string) {
  return existsSync(recordingPath(sampleId));
}

/** Replays a recorded live run, keeping its rhythm but capping long pauses. */
export async function* replay(sampleId: string): AsyncGenerator<PipelineEvent> {
  const rec = JSON.parse(await readFile(recordingPath(sampleId), "utf8")) as Recording;
  const speed = Number(process.env.DEMO_REPLAY_SPEED ?? 3);
  let last = 0;
  for (const { t, event } of rec.events) {
    const gap = Math.min((t - last) / speed, 2500);
    last = t;
    if (gap > 0) await new Promise((r) => setTimeout(r, gap));
    yield event;
  }
}

export async function recordingInfo(sampleId: string) {
  if (!hasRecording(sampleId)) return null;
  const rec = JSON.parse(await readFile(recordingPath(sampleId), "utf8")) as Recording;
  return { recordedAt: rec.recordedAt, model: rec.model };
}
