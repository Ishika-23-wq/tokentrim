import { reserveDailyLlmBudget } from "./db";
import {
  INTAKE_SYSTEM_PROMPT,
  MAX_INTAKE_INPUT_CHARS,
  validateAndNormalizeIntake,
} from "./intake-schema";
import { getDailyLlmBudgetUsd } from "./rate-limit";
import type { WorkloadLine } from "./types";

export interface IntakeExecutionResult {
  status: "success" | "fallback";
  lines?: WorkloadLine[];
  notes?: string;
  providerUsed?: string;
  fallbackReason?: string;
  code?:
    | "AI_DISABLED"
    | "NO_API_KEY"
    | "DAILY_BUDGET_EXCEEDED"
    | "TIMEOUT"
    | "INVALID_LLM_OUTPUT"
    | "UPSTREAM_ERROR";
}

// Conservative worst-case cost reservation per intake call (~1500 input + 1200 output tokens)
// Using low-cost intake models (e.g. gpt-4o-mini / claude-haiku / gemini-flash), actual cost is <$0.002,
// while reserving $0.01 guarantees at most 500 calls/day under the $5 hard ceiling.
export const ESTIMATED_INTAKE_CALL_COST_USD = 0.01;

async function callOpenAiIntake(apiKey: string, description: string): Promise<string> {
  const model = process.env.OPENAI_INTAKE_MODEL || "gpt-4o-mini";
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      temperature: 0,
      max_tokens: 1000,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: INTAKE_SYSTEM_PROMPT },
        { role: "user", content: description },
      ],
    }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) {
    throw new Error(`OpenAI HTTP ${res.status}`);
  }
  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new Error("Empty OpenAI response");
  return content;
}

async function callAnthropicIntake(apiKey: string, description: string): Promise<string> {
  const model = process.env.ANTHROPIC_INTAKE_MODEL || "claude-haiku-4-5-20251001";
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      max_tokens: 1000,
      temperature: 0,
      system: INTAKE_SYSTEM_PROMPT,
      messages: [{ role: "user", content: description }],
    }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) {
    throw new Error(`Anthropic HTTP ${res.status}`);
  }
  const data = (await res.json()) as {
    content?: Array<{ type?: string; text?: string }>;
  };
  const content = data.content?.find((c) => c.type === "text")?.text;
  if (!content) throw new Error("Empty Anthropic response");
  return content;
}

async function callGeminiIntake(apiKey: string, description: string): Promise<string> {
  const model = process.env.GEMINI_INTAKE_MODEL || "gemini-2.5-flash";
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model,
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: INTAKE_SYSTEM_PROMPT }] },
      contents: [{ role: "user", parts: [{ text: description }] }],
      generationConfig: {
        temperature: 0,
        maxOutputTokens: 1000,
        responseMimeType: "application/json",
      },
    }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) {
    throw new Error(`Gemini HTTP ${res.status}`);
  }
  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const content = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!content) throw new Error("Empty Gemini response");
  return content;
}

export async function runPlainEnglishIntake(
  description: string,
  options?: { simulateAiOff?: boolean },
): Promise<IntakeExecutionResult> {
  if (
    options?.simulateAiOff ||
    process.env.DISABLE_AI_INTAKE === "true"
  ) {
    return {
      status: "fallback",
      code: "AI_DISABLED",
      fallbackReason:
        "AI intake is turned off. Please enter or adjust your workload manually below.",
    };
  }

  const trimmed = description.trim().slice(0, MAX_INTAKE_INPUT_CHARS);
  if (!trimmed) {
    return {
      status: "fallback",
      code: "INVALID_LLM_OUTPUT",
      fallbackReason: "Please enter a workload description first.",
    };
  }

  const openAiKey = process.env.OPENAI_API_KEY?.trim();
  const anthropicKey = process.env.ANTHROPIC_API_KEY?.trim();
  const geminiKey = process.env.GEMINI_API_KEY?.trim();

  if (!openAiKey && !anthropicKey && !geminiKey) {
    return {
      status: "fallback",
      code: "NO_API_KEY",
      fallbackReason:
        "Live AI parser is not configured on this environment (no LLM API key set). Switched to manual workload builder.",
    };
  }

  const budgetLimit = getDailyLlmBudgetUsd();
  const budgetReservation = await reserveDailyLlmBudget({
    estimatedCostUsd: ESTIMATED_INTAKE_CALL_COST_USD,
    maxDailyBudgetUsd: budgetLimit,
  });

  if (!budgetReservation.allowed) {
    return {
      status: "fallback",
      code: "DAILY_BUDGET_EXCEEDED",
      fallbackReason: `Daily AI intake safety budget ($${budgetLimit.toFixed(2)}/day) has been reached. Switched to manual workload builder — cost calculations still work at 100%.`,
    };
  }

  try {
    let rawOutput: string;
    let providerUsed: string;

    if (openAiKey) {
      providerUsed = "openai";
      rawOutput = await callOpenAiIntake(openAiKey, trimmed);
    } else if (anthropicKey) {
      providerUsed = "anthropic";
      rawOutput = await callAnthropicIntake(anthropicKey, trimmed);
    } else {
      providerUsed = "google";
      rawOutput = await callGeminiIntake(geminiKey!, trimmed);
    }

    const validated = validateAndNormalizeIntake(rawOutput);
    if (!validated.ok) {
      return {
        status: "fallback",
        code: "INVALID_LLM_OUTPUT",
        providerUsed,
        fallbackReason:
          "The AI parser returned an unexpected format. Switched to the manual workload builder so you can enter numbers directly.",
      };
    }

    return {
      status: "success",
      lines: validated.lines,
      notes: validated.notes,
      providerUsed,
    };
  } catch (err) {
    const isTimeout =
      err instanceof Error &&
      (err.name === "TimeoutError" || err.message.toLowerCase().includes("abort"));
    return {
      status: "fallback",
      code: isTimeout ? "TIMEOUT" : "UPSTREAM_ERROR",
      fallbackReason: isTimeout
        ? "AI intake timed out after 8 seconds. Switched to the manual workload builder."
        : "AI intake service is temporarily unavailable. Switched to the manual workload builder.",
    };
  }
}
