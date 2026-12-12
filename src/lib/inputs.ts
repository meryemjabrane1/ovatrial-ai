import { readFile } from "node:fs/promises";
import path from "node:path";
import mammoth from "mammoth";
import type { PatientInput } from "./pipeline";
import { SAMPLES } from "./samples";

export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;

const IMAGE_TYPES = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
} as const;

export class InputError extends Error {}

/** Turns an uploaded file into the form the extraction step accepts. */
export async function inputFromFile(name: string, bytes: Buffer): Promise<PatientInput> {
  if (bytes.length > MAX_UPLOAD_BYTES) throw new InputError("The file is larger than 15 MB.");
  const ext = name.toLowerCase().split(".").pop() ?? "";
  if (ext === "pdf") return { kind: "pdf", name, base64: bytes.toString("base64") };
  if (ext in IMAGE_TYPES) {
    return { kind: "image", name, mediaType: IMAGE_TYPES[ext as keyof typeof IMAGE_TYPES], base64: bytes.toString("base64") };
  }
  if (ext === "docx") {
    const { value } = await mammoth.extractRawText({ buffer: bytes });
    if (!value.trim()) throw new InputError("The Word document has no readable text.");
    return { kind: "text", name, text: value };
  }
  if (["txt", "md", "text", "rtf", "csv", "json", "xml", "html"].includes(ext)) {
    return { kind: "text", name, text: bytes.toString("utf8") };
  }
  throw new InputError("Unsupported file type. Use PDF, Word (.docx), text or an image (PNG, JPG).");
}

export async function inputFromSample(sampleId: string): Promise<PatientInput> {
  const sample = SAMPLES.find((s) => s.id === sampleId);
  if (!sample) throw new InputError("Unknown sample patient.");
  const file = path.join(process.cwd(), "public", "samples", sample.file);
  return inputFromFile(sample.file, await readFile(file));
}
