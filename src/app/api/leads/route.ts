import { NextResponse } from "next/server";
import { z } from "zod";
import { calculateWorkloadReport } from "@/lib/cost-engine";
import { saveLeadReport } from "@/lib/db";
import { sendReportEmail } from "@/lib/email";
import {
  ProviderEnum,
  QualityRequirementEnum,
  TaskTypeEnum,
} from "@/lib/intake-schema";
import { checkIpRateLimit, getClientIp } from "@/lib/rate-limit";
import type { WorkloadLine } from "@/lib/types";

const WorkloadLineInputSchema = z.object({
  id: z.string().trim().min(1).max(80),
  label: z.string().trim().min(1).max(80),
  provider: ProviderEnum,
  modelId: z.string().trim().min(1).max(80),
  requestsPerMonth: z.number().finite().min(1).max(1_000_000_000),
  avgInputTokens: z.number().finite().min(1).max(1_000_000),
  avgOutputTokens: z.number().finite().min(1).max(200_000),
  taskType: TaskTypeEnum,
  qualityRequirement: QualityRequirementEnum,
  repeatedPrefixShare: z.number().min(0).max(1),
  batchEligibleShare: z.number().min(0).max(1),
  inferredFields: z.array(z.string()).optional(),
});

const LeadCaptureSchema = z.object({
  email: z.string().trim().email("Please enter a valid work email.").max(160),
  companyName: z.string().trim().max(120).optional(),
  role: z.string().trim().max(80).optional(),
  spendBand: z
    .enum([
      "<$500/mo",
      "$500–$2k/mo",
      "$2k–$10k/mo",
      "$10k–$50k/mo",
      "$50k+/mo",
    ])
    .optional(),
  wantsCall: z.boolean().optional(),
  alertOnly: z.boolean().optional(),
  // Simple honeypot field — must stay empty
  website: z.string().max(0, "Spam check failed.").optional(),
  workload: z.array(WorkloadLineInputSchema).min(1).max(12),
});

function resolveOrigin(request: Request): string {
  if (process.env.NEXT_PUBLIC_APP_URL) {
    return process.env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  }
  const host = request.headers.get("host");
  const proto = request.headers.get("x-forwarded-proto") || "http";
  return host ? `${proto}://${host}` : "http://localhost:3000";
}

export async function POST(request: Request) {
  const ip = getClientIp(request.headers);
  const limit = checkIpRateLimit(`leads:${ip}`, 8, 60 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: "Too many report submissions from this IP. Please try again later.",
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

  const parsed = LeadCaptureSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "Invalid submission fields.",
      },
      { status: 400 },
    );
  }

  const workload: WorkloadLine[] = parsed.data.workload;
  // Always recompute cost report server-side deterministically so client cannot tamper with savings
  const report = calculateWorkloadReport(workload);

  const saved = await saveLeadReport({
    email: parsed.data.email,
    companyName: parsed.data.companyName || undefined,
    role: parsed.data.role || undefined,
    spendBand: parsed.data.spendBand,
    wantsCall: parsed.data.wantsCall,
    alertOnly: parsed.data.alertOnly,
    workload,
    report,
  });

  const origin = resolveOrigin(request);
  const publicUrl = `${origin}/r/${saved.id}`;

  const emailResult = await sendReportEmail({
    to: parsed.data.email,
    reportUrl: publicUrl,
    report,
    alertOnly: parsed.data.alertOnly,
  });

  return NextResponse.json(
    {
      id: saved.id,
      publicUrl,
      emailSent: emailResult.sent,
      emailNotice: emailResult.reason,
      report: saved.report,
    },
    { status: 201 },
  );
}
