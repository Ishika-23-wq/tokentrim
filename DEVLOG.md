# Developer Log (DEVLOG)

> Cross-reference: Daily structured entries (`## Day X — YYYY-MM-DD`) live in [`BUILD_LOG.md`](./BUILD_LOG.md).

## 2026-12-18 — Initial Architecture, Cost Engine, Intake & CI
- **Product naming:** Named the app **TokenTrim (by Meterline)** to clearly communicate the value proposition ("cut token spend, keep quality") on Product Hunt and Hacker News.
- **Pricing & model catalog (`src/lib/pricing-catalog.ts`):** Verified live late-2026 rates across OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek, and Groq (Llama), covering flagship, mid-tier, and smallest tiers for each provider.
- **Deterministic math (`src/lib/cost-engine.ts`):** Implemented sequential waterfall accounting (Downgrade -> Smart Routing -> Prompt Caching -> Batch Pricing -> Meterline 20% Committed Capacity) with strict non-double-counting tests.
- **AI isolation (`src/lib/llm-intake.ts`):** Restricted LLM usage exclusively to `POST /api/intake`, protected by a 2,000-character limit, IP rate limit (10/hr), 8-second timeout, Zod validation + alias normalization, and a persistent `$5.00/day` hard ceiling (`daily_llm_spend`).
- **Verification (`2026-12-18`):** `npm run typecheck`, `npm run lint`, `npm test` (14/14 passing), and `npm run build` all pass cleanly. GitHub Actions CI is configured in `.github/workflows/ci.yml` on every push to `main`.
