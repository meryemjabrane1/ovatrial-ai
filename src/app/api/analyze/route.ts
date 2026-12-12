import { hasRecording, replay } from "@/lib/demo";
import { InputError, inputFromFile, inputFromSample } from "@/lib/inputs";
import { hasCredentials, LlmError, modelName } from "@/lib/llm";
import { mockEngine } from "@/lib/mock-engine";
import { liveEngine, runPipeline, type PatientInput } from "@/lib/pipeline";
import { PatientProfileSchema } from "@/lib/schemas";
import type { PipelineEvent } from "@/lib/types";

export const maxDuration = 300;

export async function POST(request: Request) {
  const form = await request.formData();
  const sampleId = form.get("sample");
  const file = form.get("file");
  const profileJson = form.get("profile");
  const live = hasCredentials();
  const forceReplay = process.env.DEMO_REPLAY === "1";

  const events = async function* (): AsyncGenerator<PipelineEvent> {
    try {
      if (typeof sampleId === "string" && hasRecording(sampleId) && (forceReplay || !live)) {
        yield { type: "engine", engine: "replay", note: "Recorded AI analysis of this sample patient" };
        yield* replay(sampleId);
        return;
      }

      let input: PatientInput;
      if (typeof profileJson === "string") {
        const profile = PatientProfileSchema.parse(JSON.parse(profileJson));
        input = { kind: "profile", name: String(form.get("sourceName") ?? "Edited profile"), profile };
      } else if (typeof sampleId === "string") {
        input = await inputFromSample(sampleId);
      } else if (file instanceof File) {
        input = await inputFromFile(file.name, Buffer.from(await file.arrayBuffer()));
      } else {
        throw new InputError("No patient file was received.");
      }

      if (live) {
        yield { type: "engine", engine: "live", note: `Live analysis with ${modelName()}` };
        yield* runPipeline(input, liveEngine);
      } else {
        yield { type: "engine", engine: "mock", note: "Offline mock engine: keyword rules, no AI" };
        yield* runPipeline(input, mockEngine);
      }
    } catch (error) {
      const message =
        error instanceof InputError || error instanceof LlmError || error instanceof Error
          ? error.message
          : "Something went wrong during the analysis.";
      console.error("[analyze]", error);
      yield { type: "error", message };
    }
  };

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      for await (const event of events()) {
        controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
      }
      controller.close();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Accel-Buffering": "no",
    },
  });
}
