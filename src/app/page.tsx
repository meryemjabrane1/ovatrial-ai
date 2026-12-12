import { connection } from "next/server";
import OvaTrialApp from "@/components/OvaTrialApp";
import { hasRecording } from "@/lib/demo";
import { hasCredentials, modelName } from "@/lib/llm";
import { SAMPLES } from "@/lib/samples";
import { loadCatalogue } from "@/lib/trials";

// Rendered per request: it reflects the API key and recordings present right now.
export const instant = false;

export default async function Home() {
  await connection();
  const catalogue = await loadCatalogue();
  const samples = SAMPLES.map(({ id, file, name, tagline, tags }) => ({
    id,
    file,
    name,
    tagline,
    tags,
    recorded: hasRecording(id),
  }));
  return (
    <OvaTrialApp
      catalogue={{ count: catalogue.count, fetchedAt: catalogue.fetchedAt }}
      samples={samples}
      live={hasCredentials()}
      model={modelName()}
    />
  );
}
