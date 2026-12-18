# Architecture — TokenTrim by Meterline

## System Diagram

```mermaid
flowchart TD
    U[Visitor Browser] -->|1. Plain-English text| API_I[POST /api/intake]
    U -->|2. Manual edits + localStorage| CE[Deterministic Cost Engine\nsrc/lib/cost-engine.ts]
    API_I --> RL1[IP Rate Limiter + $5/day DB Cap]
    RL1 -->|Allowed| LLM[OpenAI / Anthropic / Gemini API\n8s timeout]
    RL1 -->|Cap hit / No key| FB[Graceful Manual Fallback]
    LLM --> ZOD[Zod Schema + Alias Normalizer]
    ZOD -->|Valid| REV[Editable Review Step\nInferred badges]
    ZOD -->|Invalid / Timeout| FB
    REV --> CE
    FB --> CE
    CE --> RES[Results View + Waterfall Chart]
    RES -->|Optional post-result email| API_L[POST /api/leads]
    API_L --> RL2[IP Rate Limit + Honeypot + Recompute]
    RL2 --> DB[(Neon Postgres / SQLite dev)]
    RL2 --> EMAIL[Resend Transactional Email]
    DB --> PUB[Public Share Page /r/id\nEmail & Company Stripped]
    DB --> OG[Dynamic OG Image\n/r/id/opengraph-image]
```

## Data Flow: Plain-English Input to Final Report

1. **Optional AI Intake (`POST /api/intake`):** Visitor enters a plain-English workload description (≤ 2,000 chars). The server checks IP rate limits and reserves `$0.01` against the persistent daily spend ledger (`daily_llm_spend`, capped at `$5.00/day`), calls the configured LLM with an 8-second timeout, and validates JSON against `IntakeLLMResponseSchema` (Zod). On any failure, timeout, or disabled AI flag, it returns a structured `fallback` response so the manual form takes over seamlessly.
2. **Review & Edit Gate:** Extracted lines render in the structured workload form with explicit `Inferred` badges on LLM-estimated fields (`avgInputTokens`, `avgOutputTokens`, `qualityRequirement`, etc.). Form state persists automatically in `localStorage`.
3. **Deterministic Cost Engine (`src/lib/cost-engine.ts`):** Runs purely client-side for instant feedback (and is recomputed server-side on save so saved reports cannot be tampered with). Applies 5 non-overlapping sequential levers:
   1. **Model Downgrade** (cheapest model meeting `qualityRequirement` for `taskType`)
   2. **Easy-Query Routing** (conservative task-based split to a Tier-3 small model on remaining Tier 1/2 traffic)
   3. **Prompt Caching** (computed only on active post-downgrade/routing models, honoring `minCacheTokens`)
   4. **Async Batch API** (computed on remaining `batchEligibleShare`, honoring non-stacking rules like Groq)
   5. **Meterline Committed Capacity** (+20% flat discount on remaining self-serve spend)
4. **Lead Capture & Public Share (`POST /api/leads` -> `/r/[id]`):** Only shown *after* the visitor sees their results. Saves the lead + recomputed report to Postgres (`lead_reports`), sends a Resend email with the share link, strips `email` and `companyName` in `getPublicReportById()`, and serves a dynamic `1200×630` PNG Open Graph card via `next/og`.

## Why This Stack

- **Next.js App Router + TypeScript:** Gives us server-side API routes (keeping LLM/DB/email secrets off the client bundle), dynamic `generateMetadata` + `next/og` image generation for social link previews, and fast static/SSR rendering for high Lighthouse mobile scores in one deployable unit.
- **Tailwind CSS + custom SVG/HTML waterfall bars:** Zero prebuilt dashboard bloat and no heavy chart library bundle (~0 KB extra JS for charts), keeping mobile performance high and accessibility clean.
- **Zod + Vitest:** Shared schema validation between runtime API routes, LLM parsing, and unit tests.
- **Neon Serverless Postgres (`@neondatabase/serverless`) + Node built-in `node:sqlite` fallback:** Production uses real serverless Postgres via `DATABASE_URL` (`schema.sql`), while local dev and CI tests run zero-config without external cloud credentials.

## Keeping LLM Cost and Latency Bounded

- **Cost ceiling (`<= $5/day`):** `getDailyLlmBudgetUsd()` clamps `DAILY_LLM_BUDGET_USD` to a hard `$5.00` ceiling. Every call reserves `$0.01` atomically in `daily_llm_spend` before calling an upstream provider, capping usage at ≤ 500 calls/day globally even under abuse, paired with a 10 req/hour/IP sliding bucket and 2,000-char input cap.
- **Latency (`<= 8s`):** Single-shot `max_tokens: 1000`, `temperature: 0`, fast intake models (`gpt-4o-mini` / `claude-haiku` / `gemini-2.5-flash`), and an `AbortSignal.timeout(8000)` that drops back to the manual form instead of hanging.

## Scaling to 10,000 Reports a Day

1. **Distributed rate limiting:** Move IP rate limits from isolate memory (`Map`) to Upstash Redis / Vercel KV so limits share state across edge/serverless workers.
2. **Intake caching & pre-classifier:** Hash normalized plain-English descriptions in Redis so popular or repeated example prompts resolve in <5ms at $0 LLM cost.
3. **Async email queue:** Offload Resend HTTP calls from `POST /api/leads` to a lightweight queue (Inngest / Upstash QStash) with retries so email provider latency never slows report saving.
4. **CDN caching for `/r/[id]` and OG images:** Saved reports are immutable; adding `Cache-Control: public, max-age=3600, s-maxage=86400` on `/r/[id]` and its OG PNG cuts DB reads and `next/og` renders by >90% during viral X/HN traffic spikes.
