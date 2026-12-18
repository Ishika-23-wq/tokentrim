import { describe, expect, it } from "vitest";
import { calculateWorkloadReport } from "../src/lib/cost-engine";
import {
  getPublicReportById,
  reserveDailyLlmBudget,
  saveLeadReport,
} from "../src/lib/db";
import {
  HARD_DAILY_CAP_CEILING_USD,
  checkIpRateLimit,
  getDailyLlmBudgetUsd,
} from "../src/lib/rate-limit";
import type { WorkloadLine } from "../src/lib/types";

describe("Abuse protection and public report privacy", () => {
  it("enforces per-IP rate limiting within a window", () => {
    const key = `test-ip-${Date.now()}`;
    const now = 1_700_000_000_000;
    const r1 = checkIpRateLimit(key, 2, 60_000, now);
    const r2 = checkIpRateLimit(key, 2, 60_000, now + 1000);
    const r3 = checkIpRateLimit(key, 2, 60_000, now + 2000);

    expect(r1.allowed).toBe(true);
    expect(r2.allowed).toBe(true);
    expect(r3.allowed).toBe(false);
    expect(r3.remaining).toBe(0);
  });

  it("caps daily LLM budget at <= $5/day and blocks reservations once exhausted", async () => {
    process.env.DAILY_LLM_BUDGET_USD = "50";
    expect(getDailyLlmBudgetUsd()).toBe(HARD_DAILY_CAP_CEILING_USD);

    const testDate = `2099-01-${String(Math.floor(Math.random() * 28) + 1).padStart(2, "0")}`;
    const first = await reserveDailyLlmBudget({
      estimatedCostUsd: 4.99,
      maxDailyBudgetUsd: 5.0,
      utcDate: testDate,
    });
    expect(first.allowed).toBe(true);

    const second = await reserveDailyLlmBudget({
      estimatedCostUsd: 0.02,
      maxDailyBudgetUsd: 5.0,
      utcDate: testDate,
    });
    expect(second.allowed).toBe(false);
  });

  it("strips email and companyName from public shareable report records", async () => {
    const workload: WorkloadLine[] = [
      {
        id: "privacy-test-line",
        label: "Support Bot",
        provider: "openai",
        modelId: "gpt-6-2-astra",
        requestsPerMonth: 40_000,
        avgInputTokens: 2000,
        avgOutputTokens: 300,
        taskType: "chat",
        qualityRequirement: "good_enough",
        repeatedPrefixShare: 0.5,
        batchEligibleShare: 0,
      },
    ];
    const report = calculateWorkloadReport(workload);

    const saved = await saveLeadReport({
      email: "secret-founder@acme-stealth.io",
      companyName: "Stealth Corp",
      role: "CTO",
      spendBand: "$2k–$10k/mo",
      wantsCall: true,
      workload,
      report,
    });

    const publicRecord = await getPublicReportById(saved.id);
    expect(publicRecord).not.toBeNull();
    const serialized = JSON.stringify(publicRecord);
    expect(serialized).not.toContain("secret-founder@acme-stealth.io");
    expect(serialized).not.toContain("Stealth Corp");
    expect(publicRecord?.report.totals.currentMonthlyCost).toBe(
      report.totals.currentMonthlyCost,
    );
  });
});
