# LLM Prompts & Output Schema

TokenTrim uses an LLM in **exactly one place**: `src/lib/llm-intake.ts` (`POST /api/intake`), to convert messy plain-English workload descriptions into structured `WorkloadLine[]` entries for user review before deterministic cost calculation.

## Full System Prompt (`INTAKE_SYSTEM_PROMPT` in `src/lib/intake-schema.ts`)

```text
You are a structured workload extraction parser for TokenTrim (an LLM API cost audit tool).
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
}
```

## Validated Output Schema (`src/lib/intake-schema.ts`)

```ts
export const RawIntakeLineSchema = z.object({
  label: z.string().trim().min(1).max(80),
  provider: z.enum(["openai", "anthropic", "google", "mistral", "deepseek", "groq"]),
  modelId: z.string().trim().min(1).max(80),
  requestsPerMonth: z.number().int().min(1).max(1_000_000_000),
  avgInputTokens: z.number().int().min(1).max(1_000_000),
  avgOutputTokens: z.number().int().min(1).max(200_000),
  taskType: z.enum([
    "chat",
    "classification",
    "summarisation",
    "code_generation",
    "rag_qa",
    "agentic",
  ]),
  qualityRequirement: z.enum([
    "must_stay_frontier",
    "good_enough",
    "cheapest_that_works",
  ]),
  repeatedPrefixShare: z.number().min(0).max(1),
  batchEligibleShare: z.number().min(0).max(1),
  inferredFields: z.array(InferredFieldEnum).default([]),
});

export const IntakeLLMResponseSchema = z.object({
  lines: z.array(RawIntakeLineSchema).min(1).max(8),
  notes: z.string().max(300).optional(),
});
```

## Design Rationale
1. **Explicit `inferredFields` array:** Engineers distrust black-box calculators that silently guess token counts. Forcing the model to list which fields were inferred lets the UI render visible `Inferred` badges before calculation.
2. **Closed catalog + deterministic alias normalization:** Rather than trusting the LLM to always emit exact catalog slugs (users routinely write `"GPT-4-class"` or `"Claude Sonnet"`), `validateAndNormalizeIntake()` strips markdown fences, validates via Zod, and resolves aliases (`gpt-4` -> `gpt-6-2-astra`) in code.
3. **Zero pricing math in the prompt:** The prompt never mentions dollar rates or savings heuristics.

## What We Tried That Didn't Work
- **Free-form numeric heuristics without examples:** Early prompt wording produced wild swings on `"long system prompt"` (sometimes `avgInputTokens: 600` with `repeatedPrefixShare: 0.1`, hiding caching savings completely). Adding explicit anchor ranges (`3500-6000` input tokens and `0.55-0.75` prefix share for long system prompts) stabilized extraction.
- **Strict enum rejection on `modelId` at the Zod layer:** Even with `response_format: { type: "json_object" }`, models occasionally emit `"gpt-4o"` or `"claude-sonnet"` when users mention legacy names. Moving `modelId` normalization into a deterministic alias map + provider-flagship fallback prevented needless fallbacks to the manual form.
