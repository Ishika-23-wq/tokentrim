import type { LeverBreakdown } from "@/lib/types";

interface LeverWaterfallChartProps {
  currentMonthlyCost: number;
  levers: LeverBreakdown;
}

function fmtUsd(value: number): string {
  return `$${value.toLocaleString(undefined, {
    minimumFractionDigits: value < 10 && value > 0 ? 2 : 0,
    maximumFractionDigits: value < 10 && value > 0 ? 2 : 0,
  })}`;
}

export function LeverWaterfallChart({
  currentMonthlyCost,
  levers,
}: LeverWaterfallChartProps) {
  const items = [
    {
      label: "1. Model Downgrade",
      sublabel: "Right-sizing model tier for task & quality floor",
      value: levers.downgradeSavings,
      barClass: "bg-emerald-600",
    },
    {
      label: "2. Smart Routing",
      sublabel: "Splitting routine turns to a fast small model",
      value: levers.routingSavings,
      barClass: "bg-teal-600",
    },
    {
      label: "3. Prompt Caching",
      sublabel: "Caching repeated prefix on active target model(s)",
      value: levers.cachingSavings,
      barClass: "bg-sky-600",
    },
    {
      label: "4. Async Batch API",
      sublabel: "50% off deferrable 24h background traffic",
      value: levers.batchSavings,
      barClass: "bg-indigo-600",
    },
    {
      label: "5. Meterline Committed (20%)",
      sublabel: "Flat 20% discount on remaining self-serve spend",
      value: levers.meterlineCommittedSavings,
      barClass: "bg-slate-800",
    },
  ];

  const denom = Math.max(currentMonthlyCost, 1);

  return (
    <div
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
      role="region"
      aria-label="Savings contribution by optimization lever"
    >
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            Savings by Optimization Lever
          </h3>
          <p className="text-xs text-slate-600">
            Calculated sequentially so savings are never double-counted across
            levers.
          </p>
        </div>
        <span className="text-xs font-medium text-slate-500 tabular-nums">
          Baseline: {fmtUsd(currentMonthlyCost)}/mo
        </span>
      </div>

      <div className="space-y-3.5">
        {items.map((item) => {
          const pctOfBaseline = Math.min(100, (item.value / denom) * 100);
          return (
            <div key={item.label} className="space-y-1">
              <div className="flex items-baseline justify-between gap-2 text-sm">
                <div>
                  <span className="font-medium text-slate-900">
                    {item.label}
                  </span>
                  <span className="ml-2 hidden text-xs text-slate-500 sm:inline">
                    {item.sublabel}
                  </span>
                </div>
                <span className="font-semibold text-slate-900 tabular-nums">
                  {item.value > 0 ? `-${fmtUsd(item.value)}/mo` : "$0/mo"}
                  <span className="ml-1.5 text-xs font-normal text-slate-500">
                    ({pctOfBaseline.toFixed(1)}%)
                  </span>
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${item.barClass}`}
                  style={{ width: `${Math.max(pctOfBaseline, item.value > 0 ? 2 : 0)}%` }}
                  aria-hidden="true"
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
