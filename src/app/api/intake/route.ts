import { NextResponse } from "next/server";
import { z } from "zod";
import { MAX_INTAKE_INPUT_CHARS } from "@/lib/intake-schema";
import { runPlainEnglishIntake } from "@/lib/llm-intake";
import { checkIpRateLimit, getClientIp } from "@/lib/rate-limit";

const IntakeRequestSchema = z.object({
  description: z
    .string()
    .trim()
    .min(5, "Please describe your workload (at least 5 characters).")
    .max(
      MAX_INTAKE_INPUT_CHARS,
      `Description must be ${MAX_INTAKE_INPUT_CHARS} characters or fewer.`,
    ),
  simulateAiOff: z.boolean().optional(),
});

export async function POST(request: Request) {
  const ip = getClientIp(request.headers);
  const limit = checkIpRateLimit(`intake:${ip}`, 10, 60 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      {
        status: "fallback",
        code: "RATE_LIMITED",
        fallbackReason:
          "Too many AI intake requests from this IP. You can continue using the manual workload builder immediately.",
        resetAt: limit.resetAtIso,
      },
      { status: 429 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 },
    );
  }

  const parsed = IntakeRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "Invalid input.",
      },
      { status: 400 },
    );
  }

  const result = await runPlainEnglishIntake(parsed.data.description, {
    simulateAiOff: parsed.data.simulateAiOff,
  });

  if (result.status === "fallback" && result.code === "DAILY_BUDGET_EXCEEDED") {
    return NextResponse.json(result, { status: 429 });
  }

  return NextResponse.json(result, { status: 200 });
}
