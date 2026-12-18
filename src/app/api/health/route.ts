import { NextResponse } from "next/server";
import { getDailyLlmSpendUsd } from "@/lib/db";
import { getDailyLlmBudgetUsd } from "@/lib/rate-limit";

export async function GET() {
  const usage = await getDailyLlmSpendUsd();
  const budgetUsd = getDailyLlmBudgetUsd();
  return NextResponse.json({
    ok: true,
    aiConfigured: Boolean(
      process.env.OPENAI_API_KEY ||
        process.env.ANTHROPIC_API_KEY ||
        process.env.GEMINI_API_KEY,
    ),
    aiDisabled: process.env.DISABLE_AI_INTAKE === "true",
    dailyBudgetUsd: budgetUsd,
    dailySpentUsd: usage.spentUsd,
  });
}
