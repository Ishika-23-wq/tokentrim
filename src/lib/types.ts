export type ProviderId =
  | "openai"
  | "anthropic"
  | "google"
  | "mistral"
  | "deepseek"
  | "groq";

export type TaskType =
  | "chat"
  | "classification"
  | "summarisation"
  | "code_generation"
  | "rag_qa"
  | "agentic";

export type QualityRequirement =
  | "must_stay_frontier"
  | "good_enough"
  | "cheapest_that_works";

export type TierLevel = 1 | 2 | 3;

export type ModelRole = "flagship" | "mid" | "smallest";

export interface ModelPricingSpec {
  id: string;
  provider: ProviderId;
  providerLabel: string;
  name: string;
  apiModelId: string;
  role: ModelRole;
  /** USD per 1M uncached input tokens */
  inputPer1M: number;
  /** USD per 1M output tokens */
  outputPer1M: number;
  /** USD per 1M cached input read tokens, or null if unsupported */
  cacheReadPer1M: number | null;
  /** USD per 1M cache write tokens (on cache miss / refresh) */
  cacheWritePer1M: number | null;
  /** Minimum prefix tokens required for prompt caching */
  minCacheTokens: number;
  /** Fraction discounted by async 24h Batch API (e.g. 0.50 = 50% off) */
  batchDiscountRate: number;
  /** True if batch discount stacks with prompt caching */
  batchStacksWithCache: boolean;
  /** Context window in tokens */
  contextWindow: number;
  /** Quality tier (1 = frontier, 2 = strong mid-tier, 3 = small/budget) per task type */
  qualityByTask: Record<TaskType, TierLevel>;
  /** Short honest trade-off summary */
  tradeoffNote: string;
  /** Official pricing URL */
  sourceUrl: string;
}

export interface WorkloadLine {
  id: string;
  label: string;
  provider: ProviderId;
  modelId: string;
  requestsPerMonth: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  taskType: TaskType;
  qualityRequirement: QualityRequirement;
  /** 0 to 1 (fraction of input tokens that form a repeated prefix) */
  repeatedPrefixShare: number;
  /** 0 to 1 (fraction of requests deferrable up to 24 hours) */
  batchEligibleShare: number;
  /** Optional list of field names inferred by the AI intake step */
  inferredFields?: string[];
}

export interface ModelOptionComparison {
  model: ModelPricingSpec;
  monthlyCostAtLineVolume: number;
  monthlySavingsVsCurrent: number;
  qualityTierForTask: TierLevel;
  meetsRequirement: boolean;
  tradeoff: string;
}

export interface LeverBreakdown {
  downgradeSavings: number;
  routingSavings: number;
  cachingSavings: number;
  batchSavings: number;
  meterlineCommittedSavings: number;
}

export interface LineCostResult {
  lineId: string;
  label: string;
  currentModel: ModelPricingSpec;
  recommendedPrimaryModel: ModelPricingSpec;
  routedSmallModel: ModelPricingSpec | null;
  routedEasyShare: number;
  baselineMonthlyCost: number;
  afterDowngradeCost: number;
  afterRoutingCost: number;
  afterCachingCost: number;
  optimizedSelfServeMonthlyCost: number;
  optimizedWithMeterlineMonthlyCost: number;
  levers: LeverBreakdown;
  totalSelfServeMonthlySavings: number;
  totalWithMeterlineMonthlySavings: number;
  annualSelfServeSavings: number;
  annualWithMeterlineSavings: number;
  reasonSummary: string;
  cachingNote: string;
  batchNote: string;
  routingNote: string;
  topThreeOptions: ModelOptionComparison[];
}

export interface CostReport {
  generatedAt: string;
  lines: LineCostResult[];
  totals: {
    currentMonthlyCost: number;
    optimizedSelfServeMonthlyCost: number;
    optimizedWithMeterlineMonthlyCost: number;
    selfServeMonthlySavings: number;
    withMeterlineMonthlySavings: number;
    selfServeAnnualSavings: number;
    withMeterlineAnnualSavings: number;
    levers: LeverBreakdown;
    savingsTier: "high" | "standard" | "already_lean";
  };
  assumptions: {
    meterlineCommittedDiscountRate: number;
    cacheHitRate: number;
    leverOrderExplanation: string;
  };
}

export type SpendBand =
  | "<$500/mo"
  | "$500–$2k/mo"
  | "$2k–$10k/mo"
  | "$10k–$50k/mo"
  | "$50k+/mo";

export interface PublicReportRecord {
  id: string;
  createdAt: string;
  workload: WorkloadLine[];
  report: CostReport;
  spendBand?: SpendBand | null;
}
