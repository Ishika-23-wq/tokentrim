# Product Metrics — TokenTrim by Meterline

## Why Not Daily Active Users (DAU)?
An LLM cost optimizer is an episodic utility: an engineering team audits its API stack once a quarter or right after an unexpected invoice spike. Optimizing for DAU would measure people playing with sliders instead of real pipeline value for Meterline.

## North Star Metric
**Qualified High-Savings Reports Captured per Week (QHS/wk):**
The number of unique completed audits showing **>$1,000/month in recoverable spend** where the user submits a valid work email (or books a Meterline capacity call).

*Why this metric:* It directly measures both product utility (visitors trusted the math enough to save/share the breakdown) and Meterline revenue potential (teams saving >$1k/month have the spend volume to justify committed-capacity routing).

## 3 Input Metrics That Drive the North Star
1. **Calculator Completion Rate (`% of visitors who compute a report`):** Measures whether plain-English intake + manual fallback removes token-counting friction. Target: **≥ 40%**.
2. **Post-Result Lead Conversion (`% of completed reports saved/emailed`):** Measures whether the breakdown, waterfall chart, and Top-3 model comparison feel credible enough to warrant sharing internally. Target: **≥ 18%**.
3. **Public Share Viral Coefficient (`new visitors arriving via /r/[id] per saved report`):** Measures whether the dynamic Open Graph savings card and Slack-friendly public URL create organic team-to-team distribution. Target: **≥ 0.25**.

## What We Would Instrument First
1. Funnel events in PostHog / lightweight server telemetry: `page_view` -> `intake_attempted` (with `status: success | fallback`) -> `report_calculated` (bucketed by `savingsTier: high | standard | already_lean`) -> `lead_saved` (`wantsCall: true | false`) -> `public_report_viewed` (with `referrer`).
2. Per-line `inferredFieldEdited` rate after AI intake, so we can spot which default assumptions in `INTAKE_SYSTEM_PROMPT` users consistently override.

## What Number Would Make Us Change Direction
If **Post-Result Lead Conversion stays below 5%** across 300+ completed `>$1,000/mo` reports (while Calculator Completion is healthy at ≥ 35%), visitors find the numbers interesting as a toy but don't trust them enough to share with their team or talk to Meterline. That would trigger pivoting from synthetic estimation toward a **CSV usage-export importer** (OpenAI/Anthropic billing CSV upload) so numbers come directly from historical invoices rather than estimated token averages.
