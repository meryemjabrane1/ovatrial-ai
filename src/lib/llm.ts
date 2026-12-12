import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import OpenAI from "openai";
import { extractText, getDocumentProxy } from "unpdf";
import { z } from "zod";

/**
 * Provider-neutral structured calls. DeepSeek is used when DEEPSEEK_API_KEY is
 * set, Anthropic when ANTHROPIC_API_KEY is set; OVATRIAL_PROVIDER overrides.
 */
export type Provider = "deepseek" | "anthropic";

export function provider(): Provider {
  const forced = process.env.OVATRIAL_PROVIDER;
  if (forced === "deepseek" || forced === "anthropic") return forced;
  return process.env.DEEPSEEK_API_KEY ? "deepseek" : "anthropic";
}

export function modelName(): string {
  if (process.env.OVATRIAL_MODEL) return process.env.OVATRIAL_MODEL;
  return provider() === "deepseek" ? "deepseek-flash" : "claude-opus-5-5";
}

/** True when an API credential is configured for live analysis. */
export function hasCredentials() {
  return provider() === "deepseek"
    ? Boolean(process.env.DEEPSEEK_API_KEY)
    : Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
}

export class LlmError extends Error {}

export type Attachment =
  | { kind: "pdf"; name: string; base64: string }
  | { kind: "image"; name: string; mediaType: "image/png" | "image/jpeg" | "image/webp"; base64: string };

export interface StructuredRequest<S extends z.ZodType> {
  schema: S;
  system: string;
  /** The user message. An attachment, if any, is placed before it. */
  text: string;
  attachment?: Attachment;
  effort?: "low" | "medium" | "high";
  maxTokens?: number;
}

export async function structured<S extends z.ZodType>(req: StructuredRequest<S>): Promise<z.infer<S>> {
  return provider() === "deepseek" ? deepseekStructured(req) : anthropicStructured(req);
}

// ---------------------------------------------------------------- DeepSeek

let deepseek: OpenAI | null = null;
function deepseekClient() {
  deepseek ??= new OpenAI({ baseURL: "https://api.deepseek.com", apiKey: process.env.DEEPSEEK_API_KEY });
  return deepseek;
}

/** DeepSeek models that accept image input. */
const VISION_MODEL = "deepseek-flash";

async function deepseekStructured<S extends z.ZodType>(req: StructuredRequest<S>): Promise<z.infer<S>> {
  // JSON mode guarantees valid JSON but not the schema, so the schema goes in
  // the prompt and the reply is validated, with one corrective retry.
  const schemaJson = JSON.stringify(z.toJSONSchema(req.schema));
  const system = `${req.system}\n\nOutput format: reply with one json object only (no prose, no markdown fences) that conforms to this JSON Schema. Include every required property; use null where the schema allows it.\n${schemaJson}`;

  let model = modelName();
  let user: OpenAI.Chat.ChatCompletionUserMessageParam["content"] = req.text;
  if (req.attachment?.kind === "pdf") {
    const text = await pdfText(req.attachment.base64);
    user = `<document name="${req.attachment.name}">\n${text}\n</document>\n\n${req.text}`;
  } else if (req.attachment?.kind === "image") {
    model = VISION_MODEL;
    user = [
      { type: "image_url", image_url: { url: `data:${req.attachment.mediaType};base64,${req.attachment.base64}` } },
      { type: "text", text: req.text },
    ];
  }

  const messages: OpenAI.Chat.ChatCompletionMessageParam[] = [
    { role: "system", content: system },
    { role: "user", content: user },
  ];

  let lastProblem = "";
  for (let attempt = 0; attempt < 2; attempt++) {
    let completion: OpenAI.Chat.ChatCompletion;
    try {
      completion = await deepseekClient().chat.completions.create({
        model,
        messages,
        max_tokens: req.maxTokens ?? 32000,
        response_format: { type: "json_object" },
        reasoning_effort: req.effort === "low" ? "low" : "high",
      });
    } catch (error) {
      throw deepseekError(error);
    }
    const choice = completion.choices[0];
    if (choice?.finish_reason === "length") {
      throw new LlmError("The response was cut off before it finished. Try a shorter document.");
    }
    const content = choice?.message.content?.trim() ?? "";
    try {
      if (!content) throw new Error("The reply was empty.");
      const parsed = req.schema.safeParse(JSON.parse(stripFences(content)));
      if (parsed.success) return parsed.data;
      lastProblem = z.prettifyError(parsed.error);
    } catch (error) {
      lastProblem = error instanceof Error ? error.message : String(error);
    }
    messages.push(
      { role: "assistant", content: content || "{}" },
      {
        role: "user",
        content: `Your json did not match the required schema:\n${lastProblem}\nReply again with the complete corrected json object only.`,
      },
    );
  }
  throw new LlmError(`The model returned output that did not match the expected format (${lastProblem.slice(0, 200)}).`);
}

function stripFences(s: string) {
  return s.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
}

async function pdfText(base64: string) {
  const pdf = await getDocumentProxy(new Uint8Array(Buffer.from(base64, "base64")));
  const { text } = await extractText(pdf, { mergePages: true });
  if (text.replace(/\s/g, "").length < 40) {
    throw new LlmError(
      "This PDF has no text layer (it looks scanned). Export the pages as PNG or JPG images and upload one of those instead.",
    );
  }
  return text;
}

function deepseekError(error: unknown) {
  if (error instanceof OpenAI.APIError) {
    if (error.status === 401) return new LlmError("The DeepSeek API key was rejected. Check DEEPSEEK_API_KEY in .env.local.");
    if (error.status === 402) return new LlmError("The DeepSeek account has insufficient balance. Top up at platform.deepseek.com.");
    if (error.status === 429) return new LlmError("Rate limited by the DeepSeek API. Wait a minute and try again.");
    return new LlmError(`DeepSeek API error ${error.status ?? ""}: ${error.message}`);
  }
  return error instanceof Error ? error : new Error(String(error));
}

// --------------------------------------------------------------- Anthropic

let anthropic: Anthropic | null = null;
function anthropicClient() {
  anthropic ??= new Anthropic();
  return anthropic;
}

async function anthropicStructured<S extends z.ZodType>(req: StructuredRequest<S>): Promise<z.infer<S>> {
  const content: Anthropic.Beta.BetaContentBlockParam[] = [];
  if (req.attachment?.kind === "pdf") {
    content.push({ type: "document", source: { type: "base64", media_type: "application/pdf", data: req.attachment.base64 } });
  } else if (req.attachment?.kind === "image") {
    content.push({ type: "image", source: { type: "base64", media_type: req.attachment.mediaType, data: req.attachment.base64 } });
  }
  content.push({ type: "text", text: req.text });

  try {
    // Server-side fallbacks re-run the request on another model if the primary one declines.
    const response = await anthropicClient().beta.messages.parse({
      model: modelName(),
      max_tokens: req.maxTokens ?? 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: req.system,
      output_config: {
        effort: req.effort ?? "medium",
        format: betaZodOutputFormat(req.schema),
      },
      messages: [{ role: "user", content }],
    });
    if (response.stop_reason === "refusal") throw new LlmError("The model declined to process this document.");
    if (response.stop_reason === "max_tokens") {
      throw new LlmError("The response was cut off before it finished. Try a shorter document.");
    }
    if (response.parsed_output == null) {
      throw new LlmError("The model returned output that did not match the expected format.");
    }
    return response.parsed_output as z.infer<S>;
  } catch (error) {
    if (error instanceof LlmError) throw error;
    if (error instanceof Anthropic.AuthenticationError) {
      throw new LlmError("The Anthropic API key was rejected. Check ANTHROPIC_API_KEY in .env.local.");
    }
    if (error instanceof Anthropic.RateLimitError) {
      throw new LlmError("Rate limited by the Anthropic API. Wait a minute and try again.");
    }
    if (error instanceof Anthropic.APIError) {
      throw new LlmError(`Anthropic API error ${error.status ?? ""}: ${error.message}`);
    }
    throw error;
  }
}
