import { ArrowRight, CheckCircle2, Info, ShieldCheck, Sparkles } from "lucide-react";
import { TASK_TYPE_LABELS } from "@/lib/pricing-catalog";
import type { CostReport, WorkloadLine } from "@/lib/types";
import { LeverWaterfallChart } from "./LeverWaterfallChart";

interface ReportViewProps {
  report: CostReport;
  workload: WorkloadLine[];
  isPublicView?: boolean;
}

function money(val: number): string {
  return `$${val.toLocaleString(undefined, {
    minimumFractionDigits: val < 10 && val > 0 ? 2 : 0,
    maximumFractionDigits: val < 10 && val > 0 ? 2 : 0,
  })}`;
}

export function ReportView({
  report,
  workload,
  isPublicView = false,
}: ReportViewProps) {
  const { totals, lines, assumptions } = report;
  const lineInputMap = new Map(workload.map((w) => [w.id, w]));

  const pctReduction =
    totals.currentMonthlyCost > 0
      ? Math.round(
          (totals.withMeterlineMonthlySavings / totals.currentMonthlyCost) *
            100,
        )
      : 0;

  return (
    <section
      aria-label="LLM Cost Audit Results"
      className="space-y-6"
    >
      {/* Headline metrics */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              Deterministic Pricing Audit
            </span>
            <h2 className="mt-1.5 text-xl font-bold text-slate-900">
              {isPublicView
                ? "Shared LLM Cost Optimization Report"
                : "Your Instant Cost Breakdown"}
            </h2>
          </div>
          {pctReduction > 0 && (
            <span className="rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-semibold text-white tabular-nums">
              Up to {pctReduction}% total bill reduction
            </span>
          )}
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-600">
              Current Monthly Spend
            </p>
            <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums sm:text-3xl">
              {money(totals.currentMonthlyCost)}
              <span className="text-sm font-normal text-slate-500">/mo</span>
            </p>
          </div>

          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-emerald-800">
              Optimised Self-Serve
            </p>
            <p className="mt-1 text-2xl font-bold text-emerald-900 tabular-nums sm:text-3xl">
              {money(totals.optimizedSelfServeMonthlyCost)}
              <span className="text-sm font-normal text-emerald-700">/mo</span>
            </p>
            <p className="mt-0.5 text-xs text-emerald-800 tabular-nums">
              Save {money(totals.selfServeMonthlySavings)}/mo without Meterline
            </p>
          </div>

          <div className="rounded-xl border border-slate-900 bg-slate-900 p-4 text-white">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-300">
              With Meterline (20% Off)
            </p>
            <p className="mt-1 text-2xl font-bold text-white tabular-nums sm:text-3xl">
              {money(totals.optimizedWithMeterlineMonthlyCost)}
              <span className="text-sm font-normal text-slate-300">/mo</span>
            </p>
            <p className="mt-0.5 text-xs text-emerald-300 tabular-nums">
              +{money(totals.levers.meterlineCommittedSavings)}/mo committed discount
            </p>
          </div>

          <div className="rounded-xl border border-emerald-300 bg-emerald-600 p-4 text-white">
            <p className="text-xs font-medium uppercase tracking-wide text-emerald-100">
              Total Annual Savings
            </p>
            <p className="mt-1 text-2xl font-bold tabular-nums sm:text-3xl">
              {money(totals.withMeterlineAnnualSavings)}
              <span className="text-sm font-normal text-emerald-100">/yr</span>
            </p>
            <p className="mt-0.5 text-xs text-emerald-100 tabular-nums">
              ({money(totals.selfServeAnnualSavings)}/yr self-serve alone)
            </p>
          </div>
        </div>

        {/* Threshold callout: >$1000/mo high savings vs <$50/mo already lean */}
        {totals.savingsTier === "high" && (
          <div className="mt-5 flex flex-col justify-between gap-3 rounded-xl border border-emerald-300 bg-emerald-50 p-4 sm:flex-row sm:items-center">
            <div className="space-y-1">
              <p className="flex items-center gap-1.5 text-sm font-semibold text-emerald-950">
                <Sparkles className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                High-Impact Stack: {money(totals.withMeterlineMonthlySavings)}/mo in recoverable spend
              </p>
              <p className="text-xs text-emerald-900">
                Teams saving over $1,000/month qualify for Meterline&apos;s
                committed-use capacity (flat 20% off list) and automated
                complexity router—saving an extra{" "}
                <strong>{money(totals.levers.meterlineCommittedSavings)}/mo</strong>{" "}
                above self-serve optimization.
              </p>
            </div>
            {!isPublicView && (
              <a
                href="#save-report"
                className="shrink-0 rounded-lg bg-emerald-700 px-4 py-2 text-center text-xs font-semibold text-white hover:bg-emerald-800"
              >
                Book a Capacity Call Below
              </a>
            )}
          </div>
        )}

        {totals.savingsTier === "already_lean" && (
          <div className="mt-5 rounded-xl border border-sky-200 bg-sky-50 p-4">
            <p className="flex items-center gap-1.5 text-sm font-semibold text-sky-950">
              <ShieldCheck className="h-4 w-4 text-sky-700" aria-hidden="true" />
              Your stack is already lean (under $50/mo in self-serve savings)
            </p>
            <p className="mt-1 text-xs text-sky-900">
              We don&apos;t invent fake savings. Your current models and pricing
              levers are already close to the floor—save your email below if you
              just want a ping when providers drop prices for your stack.
            </p>
          </div>
        )}
      </div>

      {/* Lever waterfall chart */}
      <LeverWaterfallChart
        currentMonthlyCost={totals.currentMonthlyCost}
        levers={totals.levers}
      />

      {/* Per-line breakdown */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-lg font-bold text-slate-900">
            Per-Line Breakdown &amp; Top 3 Model Options
          </h3>
          <p className="text-xs text-slate-600">
            {assumptions.leverOrderExplanation}
          </p>
        </div>

        {lines.map((line) => {
          const inputLine = lineInputMap.get(line.lineId);
          return (
            <div
              key={line.lineId}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div className="flex flex-col justify-between gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-start">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="text-base font-bold text-slate-900">
                      {line.label}
                    </h4>
                    {inputLine && (
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                        {TASK_TYPE_LABELS[inputLine.taskType]} ·{" "}
                        {inputLine.requestsPerMonth.toLocaleString()} req/mo
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-sm text-slate-700">
                    <span className="font-medium text-slate-900">
                      {line.currentModel.name} ({money(line.baselineMonthlyCost)}/mo)
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    <span className="font-semibold text-emerald-700">
                      {line.recommendedPrimaryModel.name}
                      {line.routedSmallModel && line.routedEasyShare > 0
                        ? ` + ${Math.round(line.routedEasyShare * 100)}% ${line.routedSmallModel.name}`
                        : ""}{" "}
                      ({money(line.optimizedSelfServeMonthlyCost)}/mo self-serve)
                    </span>
                  </p>
                  <p className="mt-1 text-sm text-slate-600">
                    {line.reasonSummary}
                  </p>
                </div>

                <div className="shrink-0 tabular-nums sm:text-right">
                  <p className="text-xs font-medium text-slate-500">
                    Line Savings (w/ Meterline)
                  </p>
                  <p className="text-lg font-bold text-emerald-700">
                    {money(line.totalWithMeterlineMonthlySavings)}/mo
                  </p>
                  <p className="text-xs text-slate-500">
                    {money(line.annualWithMeterlineSavings)}/yr
                  </p>
                </div>
              </div>

              {/* Lever specifics for this line */}
              <div className="mt-4 grid gap-2 text-xs text-slate-600 sm:grid-cols-3">
                <div className="rounded-lg bg-slate-50 p-2.5">
                  <p className="font-semibold text-slate-800">Routing</p>
                  <p className="mt-0.5">{line.routingNote}</p>
                </div>
                <div className="rounded-lg bg-slate-50 p-2.5">
                  <p className="font-semibold text-slate-800">Prompt Caching</p>
                  <p className="mt-0.5">{line.cachingNote}</p>
                </div>
                <div className="rounded-lg bg-slate-50 p-2.5">
                  <p className="font-semibold text-slate-800">Batch Pricing</p>
                  <p className="mt-0.5">{line.batchNote}</p>
                </div>
              </div>

              {/* Top 3 eligible model options */}
              <div className="mt-4">
                <p className="mb-2 flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-slate-600">
                  <Info className="h-3.5 w-3.5" aria-hidden="true" />
                  Top 3 Qualifying Models for This Line (before caching/batch)
                </p>
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-2 pr-3 font-medium">Model</th>
                        <th className="py-2 pr-3 font-medium">Quality Tier</th>
                        <th className="py-2 pr-3 font-medium">Est. Monthly</th>
                        <th className="py-2 font-medium">Honest Trade-off</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {line.topThreeOptions.map((opt, idx) => (
                        <tr key={opt.model.id}>
                          <td className="py-2 pr-3 font-semibold text-slate-900">
                            {opt.model.name}
                            {idx === 0 && (
                              <span className="ml-1.5 inline-block whitespace-nowrap rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800">
                                Best Fit
                              </span>
                            )}
                          </td>
                          <td className="py-2 pr-3 text-slate-700">
                            Tier {opt.qualityTierForTask}
                          </td>
                          <td className="py-2 pr-3 font-semibold text-slate-900 tabular-nums">
                            {money(opt.monthlyCostAtLineVolume)}/mo
                          </td>
                          <td className="py-2 text-slate-600">{opt.tradeoff}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
