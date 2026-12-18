import { describe, expect, it } from "vitest";
import {
  calculateWorkloadReport,
  computeUnoptimizedMonthlyCost,
  evaluateWorkloadLine,
} from "../src/lib/cost-engine";
import {
  MODEL_BY_ID,
  MODEL_CATALOG,
  getModelsByProvider,
} from "../src/lib/pricing-catalog";
import type { ProviderId, WorkloadLine } from "../src/lib/types";

describe("Pricing catalog coverage", () => {
  it("includes all 6 required providers with flagship, mid, and smallest models", () => {
    const providers: ProviderId[] = [
      "openai",
      "anthropic",
      "google",
      "mistral",
      "deepseek",
      "groq",
    ];
    for (const p of providers) {
      const models = getModelsByProvider(p);
      expect(models.length).toBeGreaterThanOrEqual(3);
      expect(models.some((m) => m.role === "flagship")).toBe(true);
      expect(models.some((m) => m.role === "mid")).toBe(true);
      expect(models.some((m) => m.role === "smallest")).toBe(true);
    }
    expect(MODEL_CATALOG.length).toBeGreaterThanOrEqual(18);
  });
});

describe("Deterministic cost engine", () => {
  it("computes exact baseline monthly cost from published per-token rates", () => {
    const astra = MODEL_BY_ID["gpt-6-2-astra"];
    // 100k requests * 2,000 input = 200M input tokens ($8/1M = $1,600)
    // 100k requests * 500 output = 50M output tokens ($40/1M = $2,000)
    const cost = computeUnoptimizedMonthlyCost(astra, 100_000, 2000, 500);
    expect(cost).toBeCloseTo(3600, 2);
  });

  it("never double-counts caching or batch savings on a downgraded model", () => {
    const line: WorkloadLine = {
      id: "no-double-count",
      label: "Heavy Ticket Classifier on Astra",
      provider: "openai",
      modelId: "gpt-6-2-astra",
      requestsPerMonth: 200_000,
      avgInputTokens: 2000,
      avgOutputTokens: 200,
      taskType: "classification",
      qualityRequirement: "cheapest_that_works",
      repeatedPrefixShare: 0.7, // 1400 prefix tokens
      batchEligibleShare: 1.0,
    };

    const res = evaluateWorkloadLine(line);

    // 1. Levers sum cleanly to baseline - optimizedSelfServe (within rounding)
    const leverSum =
      res.levers.downgradeSavings +
      res.levers.routingSavings +
      res.levers.cachingSavings +
      res.levers.batchSavings;

    expect(
      Math.abs(
        leverSum - (res.baselineMonthlyCost - res.optimizedSelfServeMonthlyCost),
      ),
    ).toBeLessThanOrEqual(0.05);

    // 2. Total savings can never exceed baseline cost
    expect(leverSum).toBeLessThanOrEqual(res.baselineMonthlyCost);
    expect(res.optimizedSelfServeMonthlyCost).toBeGreaterThan(0);

    // 3. Caching savings on a downgraded model must be bounded by the post-downgrade cost,
    //    NOT calculated on the expensive $8/1M baseline model!
    expect(res.levers.cachingSavings).toBeLessThan(res.afterRoutingCost);
    expect(res.levers.downgradeSavings).toBeGreaterThan(
      res.levers.cachingSavings,
    );
  });

  it("respects must_stay_frontier quality floor and never downgrades to Tier 2/3", () => {
    const line: WorkloadLine = {
      id: "frontier-agent",
      label: "Autonomous Coding Agent",
      provider: "openai",
      modelId: "gpt-6-2-astra",
      requestsPerMonth: 20_000,
      avgInputTokens: 4000,
      avgOutputTokens: 1000,
      taskType: "agentic",
      qualityRequirement: "must_stay_frontier",
      repeatedPrefixShare: 0.5,
      batchEligibleShare: 0,
    };

    const res = evaluateWorkloadLine(line);
    expect(res.recommendedPrimaryModel.qualityByTask.agentic).toBe(1);
    for (const opt of res.topThreeOptions) {
      expect(opt.qualityTierForTask).toBe(1);
    }
  });

  it("applies $0 caching savings when repeated prefix is below provider minCacheTokens", () => {
    const line: WorkloadLine = {
      id: "short-prefix",
      label: "Short Prompt Classifier",
      provider: "mistral",
      modelId: "ministral-3-3b",
      requestsPerMonth: 50_000,
      avgInputTokens: 1000,
      avgOutputTokens: 200,
      taskType: "classification",
      qualityRequirement: "cheapest_that_works",
      repeatedPrefixShare: 0.5, // 500 tokens < 1024 minCacheTokens
      batchEligibleShare: 0,
    };

    const res = evaluateWorkloadLine(line);
    expect(res.levers.cachingSavings).toBe(0);
    expect(res.cachingNote).toContain("below");
  });

  it("does not stack batch discount with prompt caching on Groq Llama models", () => {
    const baseLine: WorkloadLine = {
      id: "groq-non-stack",
      label: "Groq Batch + Prefix",
      provider: "groq",
      modelId: "llama-3-1-8b-instant",
      requestsPerMonth: 1_000_000,
      avgInputTokens: 2000,
      avgOutputTokens: 500,
      taskType: "classification",
      qualityRequirement: "cheapest_that_works",
      repeatedPrefixShare: 0.5,
      batchEligibleShare: 1.0,
    };

    const res = evaluateWorkloadLine(baseLine);
    // Unoptimized: 2000M in * 0.05 ($100) + 500M out * 0.08 ($40) = $140
    expect(res.baselineMonthlyCost).toBeCloseTo(140, 2);
    // With 100% batch on Groq, batch overrides caching so final self-serve cost is exact 50% of baseline ($70)
    expect(res.optimizedSelfServeMonthlyCost).toBeCloseTo(70, 2);
  });

  it("identifies high-savings (>$1k/mo) and already-lean (<$50/mo) tiers honestly", () => {
    const highReport = calculateWorkloadReport([
      {
        id: "big",
        label: "High Volume Bot",
        provider: "openai",
        modelId: "gpt-6-2-astra",
        requestsPerMonth: 100_000,
        avgInputTokens: 3000,
        avgOutputTokens: 400,
        taskType: "chat",
        qualityRequirement: "good_enough",
        repeatedPrefixShare: 0.6,
        batchEligibleShare: 0,
      },
    ]);
    expect(highReport.totals.savingsTier).toBe("high");
    expect(highReport.totals.withMeterlineMonthlySavings).toBeGreaterThan(1000);

    const leanReport = calculateWorkloadReport([
      {
        id: "lean",
        label: "Small Lean Job",
        provider: "groq",
        modelId: "llama-3-1-8b-instant",
        requestsPerMonth: 50_000,
        avgInputTokens: 500,
        avgOutputTokens: 50,
        taskType: "classification",
        qualityRequirement: "cheapest_that_works",
        repeatedPrefixShare: 0,
        batchEligibleShare: 0,
      },
    ]);
    expect(leanReport.totals.savingsTier).toBe("already_lean");
    expect(leanReport.totals.selfServeMonthlySavings).toBeLessThan(50);
  });
});
