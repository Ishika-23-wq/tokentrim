import { MODEL_BY_ID, MODEL_CATALOG } from "./pricing-catalog";
import type {
  CostReport,
  LineCostResult,
  ModelOptionComparison,
  ModelPricingSpec,
  QualityRequirement,
  TaskType,
  TierLevel,
  WorkloadLine,
} from "./types";

export const METERLINE_COMMITTED_DISCOUNT = 0.2;
export const ASSUMED_CACHE_HIT_RATE = 0.92;

/**
 * Assumed share of requests that are "easy/routine" and can be safely routed
 * to a small Tier-3 model when the primary active model is still Tier 1 or 2.
 * Conservative percentages grounded in production query-complexity studies.
 */
export const EASY_ROUTING_SHARE_BY_TASK: Record<TaskType, number> = {
  chat: 0.4, // ~40% of support/chat turns are greetings, FAQs, or simple lookups
  rag_qa: 0.35, // ~35% are single-hop factual lookups
  summarisation: 0.3, // ~30% are short/uniform inputs
  code_generation: 0.25, // ~25% are boilerplate/autocomplete/docstrings
  agentic: 0.15, // ~15% are simple state checks or tool formatting
  classification: 0.0, // classification should usually be downgraded wholesale
};

export function maxAllowedTier(req: QualityRequirement): TierLevel {
  switch (req) {
    case "must_stay_frontier":
      return 1;
    case "good_enough":
      return 2;
    case "cheapest_that_works":
      return 3;
  }
}

export function roundCurrency(value: number): number {
  return Math.round(value * 100) / 100;
}

export function computeUnoptimizedMonthlyCost(
  model: ModelPricingSpec,
  requestsPerMonth: number,
  avgInputTokens: number,
  avgOutputTokens: number,
): number {
  const inputM = (requestsPerMonth * avgInputTokens) / 1_000_000;
  const outputM = (requestsPerMonth * avgOutputTokens) / 1_000_000;
  return inputM * model.inputPer1M + outputM * model.outputPer1M;
}

interface TokenCostBreakdown {
  totalCost: number;
  inputCost: number;
  outputCost: number;
  cachingApplied: boolean;
}

function computeModelCostWithLevers(params: {
  model: ModelPricingSpec;
  requestsPerMonth: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  repeatedPrefixShare: number;
  batchEligibleShare: number;
  applyCaching: boolean;
  applyBatch: boolean;
}): TokenCostBreakdown {
  const {
    model,
    requestsPerMonth,
    avgInputTokens,
    avgOutputTokens,
    repeatedPrefixShare,
    batchEligibleShare,
    applyCaching,
    applyBatch,
  } = params;

  const inputM = (requestsPerMonth * avgInputTokens) / 1_000_000;
  const outputM = (requestsPerMonth * avgOutputTokens) / 1_000_000;

  const prefixTokens = avgInputTokens * repeatedPrefixShare;
  const canCache =
    applyCaching &&
    repeatedPrefixShare > 0 &&
    model.cacheReadPer1M !== null &&
    prefixTokens >= model.minCacheTokens;

  // Calculate base (online) input cost with optional prompt caching
  let onlineInputCost = inputM * model.inputPer1M;
  if (canCache && model.cacheReadPer1M !== null) {
    const cachedM = inputM * repeatedPrefixShare;
    const uncachedM = inputM * (1 - repeatedPrefixShare);
    const writeRate = model.cacheWritePer1M ?? model.inputPer1M;
    const effectiveCacheRate =
      ASSUMED_CACHE_HIT_RATE * model.cacheReadPer1M +
      (1 - ASSUMED_CACHE_HIT_RATE) * writeRate;
    const cachedCost = cachedM * effectiveCacheRate;
    // Never let caching cost more than uncached (e.g. if write overhead ever exceeded hit savings)
    const effectiveCachedCost = Math.min(cachedCost, cachedM * model.inputPer1M);
    onlineInputCost = uncachedM * model.inputPer1M + effectiveCachedCost;
  }

  const onlineOutputCost = outputM * model.outputPer1M;

  if (!applyBatch || batchEligibleShare <= 0 || model.batchDiscountRate <= 0) {
    return {
      totalCost: onlineInputCost + onlineOutputCost,
      inputCost: onlineInputCost,
      outputCost: onlineOutputCost,
      cachingApplied: canCache,
    };
  }

  const onlineFrac = 1 - batchEligibleShare;
  const batchFrac = batchEligibleShare;
  const batchMult = 1 - model.batchDiscountRate;

  // If batch does NOT stack with caching (e.g. Groq), batch portion uses uncached list rate * batchMult
  const batchInputBase = model.batchStacksWithCache
    ? onlineInputCost
    : inputM * model.inputPer1M;

  const finalInputCost =
    onlineFrac * onlineInputCost + batchFrac * batchInputBase * batchMult;
  const finalOutputCost =
    onlineFrac * onlineOutputCost + batchFrac * onlineOutputCost * batchMult;

  return {
    totalCost: finalInputCost + finalOutputCost,
    inputCost: finalInputCost,
    outputCost: finalOutputCost,
    cachingApplied: canCache,
  };
}

function getEligibleModels(
  taskType: TaskType,
  qualityRequirement: QualityRequirement,
): ModelPricingSpec[] {
  const allowed = maxAllowedTier(qualityRequirement);
  return MODEL_CATALOG.filter((m) => m.qualityByTask[taskType] <= allowed);
}

function pickRoutingTarget(
  primaryModel: ModelPricingSpec,
  taskType: TaskType,
): { smallModel: ModelPricingSpec | null; share: number } {
  // Only route if primary is NOT already the cheapest tier for this task
  const rawShare = EASY_ROUTING_SHARE_BY_TASK[taskType];
  if (rawShare <= 0 || primaryModel.role === "smallest") {
    return { smallModel: null, share: 0 };
  }

  // Prefer the cheapest model overall that is meaningfully cheaper than primaryModel
  const candidates = [...MODEL_CATALOG]
    .filter((m) => m.id !== primaryModel.id)
    .sort((a, b) => {
      const aScore = a.inputPer1M + a.outputPer1M;
      const bScore = b.inputPer1M + b.outputPer1M;
      return aScore - bScore;
    });

  const smallModel = candidates[0] ?? null;
  if (!smallModel) return { smallModel: null, share: 0 };

  const primaryUnit = primaryModel.inputPer1M + primaryModel.outputPer1M;
  const smallUnit = smallModel.inputPer1M + smallModel.outputPer1M;
  if (smallUnit >= primaryUnit * 0.8) {
    return { smallModel: null, share: 0 };
  }

  return { smallModel, share: rawShare };
}

function buildReasonSummary(params: {
  currentModel: ModelPricingSpec;
  recommendedPrimary: ModelPricingSpec;
  routedSmall: ModelPricingSpec | null;
  routedShare: number;
  downgradeSavings: number;
  routingSavings: number;
  cachingSavings: number;
  batchSavings: number;
  taskType: TaskType;
  qualityRequirement: QualityRequirement;
}): string {
  const {
    currentModel,
    recommendedPrimary,
    routedSmall,
    routedShare,
    downgradeSavings,
    routingSavings,
    cachingSavings,
    batchSavings,
    taskType,
    qualityRequirement,
  } = params;

  const parts: string[] = [];

  if (downgradeSavings > 0.5 && currentModel.id !== recommendedPrimary.id) {
    parts.push(
      `Switch from ${currentModel.name} to ${recommendedPrimary.name} (meets "${qualityRequirement.replace(/_/g, " ")}" quality for ${taskType.replace(/_/g, " ")})`,
    );
  } else {
    parts.push(`Keep ${recommendedPrimary.name} as the primary model`);
  }

  if (routingSavings > 0.5 && routedSmall) {
    parts.push(
      `route ${Math.round(routedShare * 100)}% of easy queries to ${routedSmall.name}`,
    );
  }
  if (cachingSavings > 0.5) {
    parts.push(`cache the repeated prompt prefix`);
  }
  if (batchSavings > 0.5) {
    parts.push(`batch eligible async traffic for 50% off`);
  }

  if (parts.length === 1 && downgradeSavings <= 0.5) {
    return `${currentModel.name} is already near-optimal for this workload configuration.`;
  }

  return `${parts[0]}${parts.length > 1 ? `, and ${parts.slice(1).join(", ")}` : ""}.`;
}

export function evaluateWorkloadLine(line: WorkloadLine): LineCostResult {
  const currentModel = MODEL_BY_ID[line.modelId] ?? MODEL_CATALOG[0];

  const baselineCost = computeUnoptimizedMonthlyCost(
    currentModel,
    line.requestsPerMonth,
    line.avgInputTokens,
    line.avgOutputTokens,
  );

  // Build sorted list of all models by monthly cost at this line's volume
  const sortedByLineCost = [...MODEL_CATALOG]
    .map((model) => {
      const cost = computeUnoptimizedMonthlyCost(
        model,
        line.requestsPerMonth,
        line.avgInputTokens,
        line.avgOutputTokens,
      );
      const tier = model.qualityByTask[line.taskType];
      const meetsRequirement = tier <= maxAllowedTier(line.qualityRequirement);
      return {
        model,
        monthlyCostAtLineVolume: roundCurrency(cost),
        monthlySavingsVsCurrent: roundCurrency(Math.max(0, baselineCost - cost)),
        qualityTierForTask: tier,
        meetsRequirement,
        tradeoff: model.tradeoffNote,
      } satisfies ModelOptionComparison;
    })
    .sort((a, b) => a.monthlyCostAtLineVolume - b.monthlyCostAtLineVolume);

  // Step 1: Model Downgrade — pick cheapest eligible model that is not more expensive than current
  const eligible = getEligibleModels(line.taskType, line.qualityRequirement)
    .map((m) => ({
      model: m,
      cost: computeUnoptimizedMonthlyCost(
        m,
        line.requestsPerMonth,
        line.avgInputTokens,
        line.avgOutputTokens,
      ),
    }))
    .sort((a, b) => a.cost - b.cost);

  const cheapestEligible = eligible[0];
  const recommendedPrimary =
    cheapestEligible && cheapestEligible.cost < baselineCost * 0.99
      ? cheapestEligible.model
      : currentModel;

  const afterDowngradeCost = computeUnoptimizedMonthlyCost(
    recommendedPrimary,
    line.requestsPerMonth,
    line.avgInputTokens,
    line.avgOutputTokens,
  );
  const downgradeSavings = Math.max(0, baselineCost - afterDowngradeCost);

  // Step 2: Smart Routing — applied to post-downgrade primary model
  const { smallModel: routedSmallModel, share: routedEasyShare } =
    pickRoutingTarget(recommendedPrimary, line.taskType);

  const primaryShare = 1 - routedEasyShare;
  const primaryPostRoutingBase = afterDowngradeCost * primaryShare;
  const smallPostRoutingBase = routedSmallModel
    ? computeUnoptimizedMonthlyCost(
        routedSmallModel,
        line.requestsPerMonth * routedEasyShare,
        line.avgInputTokens,
        line.avgOutputTokens,
      )
    : 0;

  const afterRoutingCost = primaryPostRoutingBase + smallPostRoutingBase;
  const routingSavings = Math.max(0, afterDowngradeCost - afterRoutingCost);

  // Step 3: Prompt Caching — applied to the post-downgrade, post-routing active model mix
  const primaryWithCache = computeModelCostWithLevers({
    model: recommendedPrimary,
    requestsPerMonth: line.requestsPerMonth * primaryShare,
    avgInputTokens: line.avgInputTokens,
    avgOutputTokens: line.avgOutputTokens,
    repeatedPrefixShare: line.repeatedPrefixShare,
    batchEligibleShare: line.batchEligibleShare,
    applyCaching: true,
    applyBatch: false,
  });

  const smallWithCache = routedSmallModel
    ? computeModelCostWithLevers({
        model: routedSmallModel,
        requestsPerMonth: line.requestsPerMonth * routedEasyShare,
        avgInputTokens: line.avgInputTokens,
        avgOutputTokens: line.avgOutputTokens,
        repeatedPrefixShare: line.repeatedPrefixShare,
        batchEligibleShare: line.batchEligibleShare,
        applyCaching: true,
        applyBatch: false,
      })
    : { totalCost: 0, cachingApplied: false };

  const afterCachingCost =
    primaryWithCache.totalCost + smallWithCache.totalCost;
  const cachingSavings = Math.max(0, afterRoutingCost - afterCachingCost);

  // Step 4: Batch Pricing — applied to batchEligibleShare of the remaining post-caching mix
  const primaryWithBatch = computeModelCostWithLevers({
    model: recommendedPrimary,
    requestsPerMonth: line.requestsPerMonth * primaryShare,
    avgInputTokens: line.avgInputTokens,
    avgOutputTokens: line.avgOutputTokens,
    repeatedPrefixShare: line.repeatedPrefixShare,
    batchEligibleShare: line.batchEligibleShare,
    applyCaching: true,
    applyBatch: true,
  });

  const smallWithBatch = routedSmallModel
    ? computeModelCostWithLevers({
        model: routedSmallModel,
        requestsPerMonth: line.requestsPerMonth * routedEasyShare,
        avgInputTokens: line.avgInputTokens,
        avgOutputTokens: line.avgOutputTokens,
        repeatedPrefixShare: line.repeatedPrefixShare,
        batchEligibleShare: line.batchEligibleShare,
        applyCaching: true,
        applyBatch: true,
      })
    : { totalCost: 0, cachingApplied: false };

  const optimizedSelfServeCost =
    primaryWithBatch.totalCost + smallWithBatch.totalCost;
  const batchSavings = Math.max(0, afterCachingCost - optimizedSelfServeCost);

  // Step 5: Meterline Committed Capacity (+20% off remaining self-serve spend)
  const meterlineCommittedSavings =
    optimizedSelfServeCost * METERLINE_COMMITTED_DISCOUNT;
  const optimizedWithMeterlineCost =
    optimizedSelfServeCost - meterlineCommittedSavings;

  const totalSelfServeMonthlySavings = Math.max(
    0,
    baselineCost - optimizedSelfServeCost,
  );
  const totalWithMeterlineMonthlySavings = Math.max(
    0,
    baselineCost - optimizedWithMeterlineCost,
  );

  // Top 3 eligible model options (always include recommendedPrimary first if eligible)
  const eligibleOptions = sortedByLineCost.filter((o) => o.meetsRequirement);
  const topThreeOptions = eligibleOptions.slice(0, 3);

  // Explain caching & batch edge cases transparently
  const prefixTokens = Math.round(line.avgInputTokens * line.repeatedPrefixShare);
  let cachingNote = "No repeated prefix configured.";
  if (line.repeatedPrefixShare > 0) {
    if (cachingSavings === 0 && !primaryWithCache.cachingApplied && !smallWithCache.cachingApplied) {
      cachingNote = `Repeated prefix (~${prefixTokens} tokens) is below ${recommendedPrimary.name}'s ${recommendedPrimary.minCacheTokens}-token minimum cache threshold, so $0 caching savings were counted.`;
    } else if (!primaryWithCache.cachingApplied && smallWithCache.cachingApplied && routedSmallModel) {
      cachingNote = `Repeated prefix (~${prefixTokens} tokens) is below ${recommendedPrimary.name}'s ${recommendedPrimary.minCacheTokens}-token cache threshold; caching applied only to the ${routedSmallModel.name} routed portion.`;
    } else {
      cachingNote = `Applied ${Math.round(ASSUMED_CACHE_HIT_RATE * 100)}% cache hit rate on ${prefixTokens} prefix tokens using ${recommendedPrimary.name}'s actual cache read/write rates (never on the replaced model).`;
    }
  }

  let batchNote = "No batch-deferrable traffic configured.";
  if (line.batchEligibleShare > 0) {
    if (!recommendedPrimary.batchStacksWithCache && cachingSavings > 0) {
      batchNote = `${recommendedPrimary.providerLabel} batch discount (${Math.round(recommendedPrimary.batchDiscountRate * 100)}%) does not stack with prompt caching; batch portion was computed from uncached list rates.`;
    } else if (recommendedPrimary.batchDiscountRate === 0) {
      batchNote = `${recommendedPrimary.name} is already on off-peak pricing, so no additional batch discount was applied.`;
    } else {
      batchNote = `Applied ${Math.round(recommendedPrimary.batchDiscountRate * 100)}% async batch discount on ${Math.round(line.batchEligibleShare * 100)}% of traffic.`;
    }
  }

  const routingNote =
    routedSmallModel && routedEasyShare > 0
      ? `Routes ${Math.round(routedEasyShare * 100)}% of routine ${line.taskType.replace(/_/g, " ")} requests to ${routedSmallModel.name} while keeping ${Math.round(primaryShare * 100)}% on ${recommendedPrimary.name}.`
      : recommendedPrimary.role === "smallest"
        ? `All traffic already targets a small budget model (${recommendedPrimary.name}); no further split needed.`
        : `All ${line.taskType.replace(/_/g, " ")} requests kept on ${recommendedPrimary.name}.`;

  return {
    lineId: line.id,
    label: line.label || "Workload line",
    currentModel,
    recommendedPrimaryModel: recommendedPrimary,
    routedSmallModel,
    routedEasyShare,
    baselineMonthlyCost: roundCurrency(baselineCost),
    afterDowngradeCost: roundCurrency(afterDowngradeCost),
    afterRoutingCost: roundCurrency(afterRoutingCost),
    afterCachingCost: roundCurrency(afterCachingCost),
    optimizedSelfServeMonthlyCost: roundCurrency(optimizedSelfServeCost),
    optimizedWithMeterlineMonthlyCost: roundCurrency(optimizedWithMeterlineCost),
    levers: {
      downgradeSavings: roundCurrency(downgradeSavings),
      routingSavings: roundCurrency(routingSavings),
      cachingSavings: roundCurrency(cachingSavings),
      batchSavings: roundCurrency(batchSavings),
      meterlineCommittedSavings: roundCurrency(meterlineCommittedSavings),
    },
    totalSelfServeMonthlySavings: roundCurrency(totalSelfServeMonthlySavings),
    totalWithMeterlineMonthlySavings: roundCurrency(
      totalWithMeterlineMonthlySavings,
    ),
    annualSelfServeSavings: roundCurrency(totalSelfServeMonthlySavings * 12),
    annualWithMeterlineSavings: roundCurrency(
      totalWithMeterlineMonthlySavings * 12,
    ),
    reasonSummary: buildReasonSummary({
      currentModel,
      recommendedPrimary,
      routedSmall: routedSmallModel,
      routedShare: routedEasyShare,
      downgradeSavings,
      routingSavings,
      cachingSavings,
      batchSavings,
      taskType: line.taskType,
      qualityRequirement: line.qualityRequirement,
    }),
    cachingNote,
    batchNote,
    routingNote,
    topThreeOptions,
  };
}

export function calculateWorkloadReport(lines: WorkloadLine[]): CostReport {
  const evaluatedLines = lines.map(evaluateWorkloadLine);

  const rawCurrent = evaluatedLines.reduce(
    (sum, l) => sum + l.baselineMonthlyCost,
    0,
  );
  const rawSelfServeOpt = evaluatedLines.reduce(
    (sum, l) => sum + l.optimizedSelfServeMonthlyCost,
    0,
  );
  const rawMeterlineOpt = evaluatedLines.reduce(
    (sum, l) => sum + l.optimizedWithMeterlineMonthlyCost,
    0,
  );

  const downgradeSavings = roundCurrency(
    evaluatedLines.reduce((sum, l) => sum + l.levers.downgradeSavings, 0),
  );
  const routingSavings = roundCurrency(
    evaluatedLines.reduce((sum, l) => sum + l.levers.routingSavings, 0),
  );
  const cachingSavings = roundCurrency(
    evaluatedLines.reduce((sum, l) => sum + l.levers.cachingSavings, 0),
  );
  const batchSavings = roundCurrency(
    evaluatedLines.reduce((sum, l) => sum + l.levers.batchSavings, 0),
  );
  const meterlineCommittedSavings = roundCurrency(
    evaluatedLines.reduce(
      (sum, l) => sum + l.levers.meterlineCommittedSavings,
      0,
    ),
  );

  const currentMonthlyCost = roundCurrency(rawCurrent);
  const optimizedSelfServeMonthlyCost = roundCurrency(rawSelfServeOpt);
  const optimizedWithMeterlineMonthlyCost = roundCurrency(rawMeterlineOpt);

  const selfServeMonthlySavings = roundCurrency(
    Math.max(0, currentMonthlyCost - optimizedSelfServeMonthlyCost),
  );
  const withMeterlineMonthlySavings = roundCurrency(
    Math.max(0, currentMonthlyCost - optimizedWithMeterlineMonthlyCost),
  );

  const savingsTier: CostReport["totals"]["savingsTier"] =
    withMeterlineMonthlySavings >= 1000
      ? "high"
      : selfServeMonthlySavings < 50
        ? "already_lean"
        : "standard";

  return {
    generatedAt: new Date().toISOString(),
    lines: evaluatedLines,
    totals: {
      currentMonthlyCost,
      optimizedSelfServeMonthlyCost,
      optimizedWithMeterlineMonthlyCost,
      selfServeMonthlySavings,
      withMeterlineMonthlySavings,
      selfServeAnnualSavings: roundCurrency(selfServeMonthlySavings * 12),
      withMeterlineAnnualSavings: roundCurrency(
        withMeterlineMonthlySavings * 12,
      ),
      levers: {
        downgradeSavings,
        routingSavings,
        cachingSavings,
        batchSavings,
        meterlineCommittedSavings,
      },
      savingsTier,
    },
    assumptions: {
      meterlineCommittedDiscountRate: METERLINE_COMMITTED_DISCOUNT,
      cacheHitRate: ASSUMED_CACHE_HIT_RATE,
      leverOrderExplanation:
        "Levers apply sequentially without double-counting: (1) Model Downgrade on baseline volume -> (2) Easy-Query Routing on the post-downgrade model -> (3) Prompt Caching on the active target model(s) -> (4) Async Batch Pricing on remaining eligible traffic -> (5) Meterline 20% Committed Capacity discount on remaining spend.",
    },
  };
}
