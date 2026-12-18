import { z } from "zod";
import { MODEL_BY_ID, MODEL_CATALOG } from "./pricing-catalog";
import type { ProviderId, QualityRequirement, TaskType, WorkloadLine } from "./types";

export const MAX_INTAKE_INPUT_CHARS = 2000;

export const ProviderEnum = z.enum([
  "openai",
  "anthropic",
  "google",
  "mistral",
  "deepseek",
  "groq",
]);

export const TaskTypeEnum = z.enum([
  "chat",
  "classification",
  "summarisation",
  "code_generation",
  "rag_qa",
  "agentic",
]);

export const QualityRequirementEnum = z.enum([
  "must_stay_frontier",
  "good_enough",
  "cheapest_that_works",
]);

export const InferredFieldEnum = z.enum([
  "provider",
  "modelId",
  "requestsPerMonth",
  "avgInputTokens",
  "avgOutputTokens",
  "taskType",
  "qualityRequirement",
  "repeatedPrefixShare",
  "batchEligibleShare",
]);

export const RawIntakeLineSchema = z.object({
  label: z.string().trim().min(1).max(80),
  provider: ProviderEnum,
  modelId: z.string().trim().min(1).max(80),
  requestsPerMonth: z.number().int().min(1).max(1_000_000_000),
  avgInputTokens: z.number().int().min(1).max(1_000_000),
  avgOutputTokens: z.number().int().min(1).max(200_000),
  taskType: TaskTypeEnum,
  qualityRequirement: QualityRequirementEnum,
  repeatedPrefixShare: z.number().min(0).max(1),
  batchEligibleShare: z.number().min(0).max(1),
  inferredFields: z.array(InferredFieldEnum).default([]),
});

export const IntakeLLMResponseSchema = z.object({
  lines: z.array(RawIntakeLineSchema).min(1).max(8),
  notes: z.string().max(300).optional(),
});

export type IntakeLLMResponse = z.infer<typeof IntakeLLMResponseSchema>;

export const INTAKE_SYSTEM_PROMPT = `You are a structured workload extraction parser for TokenTrim (an LLM API cost audit tool).
Convert the user's plain-English description of their LLM usage into a JSON object matching the exact schema below.

Allowed modelId values (pick the closest match when the user mentions a model family):
- OpenAI: "gpt-6-2-astra" (flagship / GPT-4 / GPT-5 / GPT-6 frontier), "gpt-6-2-sol" (mid-tier), "gpt-6-luna" (mini / nano / small)
- Anthropic: "claude-opus-5-5" (Opus), "claude-sonnet-5-5" (Sonnet), "claude-haiku-5-5" (Haiku)
- Google: "gemini-4-carbon" (Pro / Ultra / Carbon), "gemini-4-hydrogen" (Flash / Hydrogen), "gemini-3-5-flash-lite" (Flash-Lite)
- Mistral: "mistral-large-4", "mistral-small-4", "ministral-3-3b"
- DeepSeek: "deepseek-v4-pro", "deepseek-flash", "deepseek-flash-offpeak"
- Groq: "llama-3-3-70b-versatile", "llama-4-maverick", "llama-3-1-8b-instant"

Allowed taskType values:
"chat", "classification", "summarisation", "code_generation", "rag_qa", "agentic"

Allowed qualityRequirement values:
"must_stay_frontier", "good_enough", "cheapest_that_works"

Estimation rules when the user omits exact numbers:
- Support/chat turn: avgInputTokens ~ 1800, avgOutputTokens ~ 350. If "long system prompt" or "RAG context" is mentioned, bump avgInputTokens to 3500-6000 and repeatedPrefixShare to 0.55-0.75.
- Classification/tagging: avgInputTokens ~ 600, avgOutputTokens ~ 40, qualityRequirement "cheapest_that_works" or "good_enough". If "nightly" or "batch" is mentioned, set batchEligibleShare to 1.0.
- Summarisation: avgInputTokens ~ 3000, avgOutputTokens ~ 300.
- Code generation / Agentic: avgInputTokens ~ 4000, avgOutputTokens ~ 800.
- Whenever you estimate or default ANY field not explicitly stated by the user, include that exact field name in "inferredFields" from:
  ["provider", "modelId", "requestsPerMonth", "avgInputTokens", "avgOutputTokens", "taskType", "qualityRequirement", "repeatedPrefixShare", "batchEligibleShare"].

Output ONLY valid JSON (no markdown fences, no commentary) with top-level shape:
{
  "lines": [
    {
      "label": string,
      "provider": "openai" | "anthropic" | "google" | "mistral" | "deepseek" | "groq",
      "modelId": string,
      "requestsPerMonth": integer,
      "avgInputTokens": integer,
      "avgOutputTokens": integer,
      "taskType": string,
      "qualityRequirement": string,
      "repeatedPrefixShare": number (0.0 to 1.0),
      "batchEligibleShare": number (0.0 to 1.0),
      "inferredFields": string[]
    }
  ],
  "notes": string (optional brief assumption summary, <= 200 chars)
}`;

const MODEL_ALIAS_MAP: Record<string, string> = {
  "gpt-4": "gpt-6-2-astra",
  "gpt-4o": "gpt-6-2-sol",
  "gpt-4o-mini": "gpt-6-luna",
  "gpt-5": "gpt-6-2-astra",
  "gpt-6": "gpt-6-2-astra",
  "gpt-6.2-astra": "gpt-6-2-astra",
  "gpt-6.2-sol": "gpt-6-2-sol",
  "gpt-6-luna": "gpt-6-luna",
  "claude-opus": "claude-opus-5-5",
  "claude-sonnet": "claude-sonnet-5-5",
  "claude-haiku": "claude-haiku-5-5",
  "gemini-pro": "gemini-4-carbon",
  "gemini-flash": "gemini-4-hydrogen",
  "gemini-flash-lite": "gemini-3-5-flash-lite",
  "llama-70b": "llama-3-3-70b-versatile",
  "llama-8b": "llama-3-1-8b-instant",
};

/**
 * Validates raw JSON (or parsed object) returned by the LLM and normalizes
 * modelId aliases against the pricing catalog.
 */
export function validateAndNormalizeIntake(
  rawInput: unknown,
): { ok: true; lines: WorkloadLine[]; notes?: string } | { ok: false; error: string } {
  let parsedJson = rawInput;
  if (typeof rawInput === "string") {
    const cleaned = rawInput
      .trim()
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/```$/i, "")
      .trim();
    try {
      parsedJson = JSON.parse(cleaned);
    } catch {
      return { ok: false, error: "LLM output was not valid JSON." };
    }
  }

  const result = IntakeLLMResponseSchema.safeParse(parsedJson);
  if (!result.success) {
    return {
      ok: false,
      error: `LLM output failed schema validation: ${result.error.issues
        .map((i) => `${i.path.join(".")}: ${i.message}`)
        .slice(0, 3)
        .join("; ")}`,
    };
  }

  const normalizedLines: WorkloadLine[] = result.data.lines.map((line, index) => {
    let resolvedModel = MODEL_BY_ID[line.modelId];
    const inferred = new Set<string>(line.inferredFields);

    if (!resolvedModel) {
      const aliasTarget = MODEL_ALIAS_MAP[line.modelId.toLowerCase()];
      if (aliasTarget && MODEL_BY_ID[aliasTarget]) {
        resolvedModel = MODEL_BY_ID[aliasTarget];
      } else {
        // Fall back to the flagship model of the selected provider
        resolvedModel =
          MODEL_CATALOG.find(
            (m) => m.provider === line.provider && m.role === "flagship",
          ) ?? MODEL_CATALOG[0];
        inferred.add("modelId");
      }
    }

    const provider: ProviderId = resolvedModel.provider;
    return {
      id: `line-${Date.now()}-${index + 1}`,
      label: line.label,
      provider,
      modelId: resolvedModel.id,
      requestsPerMonth: line.requestsPerMonth,
      avgInputTokens: line.avgInputTokens,
      avgOutputTokens: line.avgOutputTokens,
      taskType: line.taskType as TaskType,
      qualityRequirement: line.qualityRequirement as QualityRequirement,
      repeatedPrefixShare: Math.min(1, Math.max(0, line.repeatedPrefixShare)),
      batchEligibleShare: Math.min(1, Math.max(0, line.batchEligibleShare)),
      inferredFields: Array.from(inferred),
    };
  });

  return {
    ok: true,
    lines: normalizedLines,
    notes: result.data.notes,
  };
}
