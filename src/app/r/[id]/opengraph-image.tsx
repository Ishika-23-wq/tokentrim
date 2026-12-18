import { ImageResponse } from "next/og";
import { getPublicReportById } from "@/lib/db";

export const runtime = "nodejs";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

function fmtUsd(val: number): string {
  return `$${Math.round(val).toLocaleString()}`;
}

export default async function OpenGraphImage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const record = await getPublicReportById(id);

  const currentMo = record ? fmtUsd(record.report.totals.currentMonthlyCost) : "$0";
  const optMo = record
    ? fmtUsd(record.report.totals.optimizedWithMeterlineMonthlyCost)
    : "$0";
  const annualSavings = record
    ? fmtUsd(record.report.totals.withMeterlineAnnualSavings)
    : "$0";
  const selfServeAnnual = record
    ? fmtUsd(record.report.totals.selfServeAnnualSavings)
    : "$0";
  const lineCount = record ? record.report.lines.length : 0;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#0f172a",
          color: "#ffffff",
          padding: "56px 64px",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <div
              style={{
                width: "44px",
                height: "44px",
                borderRadius: "10px",
                backgroundColor: "#10b981",
                color: "#0f172a",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "24px",
                fontWeight: 800,
              }}
            >
              T
            </div>
            <span style={{ fontSize: "28px", fontWeight: 700 }}>
              TokenTrim by Meterline
            </span>
          </div>
          <span
            style={{
              fontSize: "20px",
              color: "#94a3b8",
              border: "1px solid #334155",
              borderRadius: "999px",
              padding: "8px 18px",
            }}
          >
            {lineCount} Workload {lineCount === 1 ? "Line" : "Lines"} Audited
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          <span
            style={{
              fontSize: "22px",
              fontWeight: 600,
              color: "#34d399",
              textTransform: "uppercase",
              letterSpacing: "1.5px",
            }}
          >
            Projected Annual LLM Savings
          </span>
          <span
            style={{
              fontSize: "96px",
              fontWeight: 800,
              lineHeight: 1.05,
              color: "#ffffff",
            }}
          >
            {annualSavings}/yr
          </span>
          <span style={{ fontSize: "24px", color: "#cbd5e1" }}>
            ({selfServeAnnual}/yr self-serve + 20% Meterline committed capacity)
          </span>
        </div>

        <div
          style={{
            display: "flex",
            gap: "32px",
            borderTop: "1px solid #1e293b",
            paddingTop: "28px",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: "18px", color: "#94a3b8" }}>
              Current Spend
            </span>
            <span style={{ fontSize: "34px", fontWeight: 700 }}>
              {currentMo}/mo
            </span>
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: "18px", color: "#94a3b8" }}>
              Optimised Spend
            </span>
            <span
              style={{ fontSize: "34px", fontWeight: 700, color: "#34d399" }}
            >
              {optMo}/mo
            </span>
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}
