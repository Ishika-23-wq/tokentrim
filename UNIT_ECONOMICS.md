# Unit Economics — TokenTrim Lead Engine for Meterline

## Value of a Converted Customer to Meterline
Meterline sells committed-use LLM API capacity at a 20% discount off public list rates and operates a smart routing gateway.

Assumptions for a typical qualified inbound customer (qualified via TokenTrim's `>$1,000/mo savings` trigger, meaning baseline spend is typically **$4,000–$15,000/mo**):
- **Average optimized monthly spend routed through Meterline:** **$5,000/mo** ($60,000/year gross API volume)
- **Meterline net gross margin on committed capacity + routing:** **18%** (Meterline buys wholesale/committed capacity at ~35–38% below list and passes 20% savings to the customer)
- **Gross profit per customer:** $5,000 × 18% = **$900/month** ($10,800/year)
- **Expected customer lifetime (retention):** **24 months** (8% annual logo churn once integrated into production routing; conservative 24-month payback cap)
- **Customer LTV (gross margin basis):** $900 × 24 = **$21,600 per converted customer**

## Customer Acquisition Cost (CAC) by GTM Channel
- **Infrastructure cost of TokenTrim:**
  - Hosting (Vercel + Neon free/pro tiers + Resend): **~$45/month**
  - AI intake LLM cap (hard `$5/day` ceiling, realistic average ~$1.20/day at 120 audits/day): **~$36/month**
  - Total tool opex: **~$81/month**
- **Channel 1 — Organic HN / Technical Content / X:**
  - Engineering/founder content effort (valued at ~15 hrs/mo × $75/hr opportunity cost = $1,125/mo + $81 tool opex = $1,206/mo). At 3 converted customers/month from organic traffic, **CAC ≈ $402**.
- **Channel 2 — Direct Founder / MLOps Community Outbound:**
  - ~10 hrs/mo founder time ($750/mo). At 2 converted customers/month, **CAC ≈ $375**.
- **Channel 3 — Meterline Portfolio / Customer Referral Loop:**
  - Negligible incremental cost (~$100/mo). At 2 converted customers/month, **CAC ≈ $50**.
- **Blended CAC:** **~$325–$400**, yielding an **LTV:CAC ratio > 50:1** (and < 1 month CAC payback).

## Funnel Conversion Math to Break Even & Profit
Required funnel from **Completed Report → Email Saved → Call Booked → Paying Customer**:
- Assume **1,000 completed reports/month**:
  - **20%** save/email their report = **200 leads**
  - **25%** of leads show `>$1,000/mo` savings & book a capacity call (5% of total reports) = **50 calls**
  - **15%** of booked calls convert to a Meterline production pilot = **7.5 paying customers/month** (0.75% report-to-customer)
- Even at a pessimistic **0.3% report-to-customer** rate (3 customers/mo), monthly new LTV added is 3 × $21,600 = **$64,800** against ~$1,200/mo blended acquisition cost.

## What Must Be True to Drive $1M ARR in 18 Months
Note: We count **net Meterline ARR** (gross margin revenue, $10,800/yr per customer), NOT pass-through token billing:
- **Target:** $1,000,000 net ARR ÷ $10,800/yr per customer ≈ **93 active paying customers** by Month 18 (or ~105 gross logos assuming 10% churn).
- That requires **~6 new customers/month** on average across 18 months.
- At a **0.75% report-to-customer conversion rate**, TokenTrim needs **~800 completed audits/month** (~14,400 audits over 18 months).
- **Three operational assumptions that must hold:**
  1. At least **35%** of audited teams have ≥ $4k/mo baseline spend (not hobbyists).
  2. Public `/r/[id]` OG shares drive a **k-factor ≥ 0.25** (each 4 saved reports bring at least 1 new engineer via Slack/X).
  3. Meterline's gateway maintains **<50ms routing latency** and SOC2/zero-retention trust so technical pilots close within 21 days.
