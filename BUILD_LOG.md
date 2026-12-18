# Build Log — TokenTrim by Meterline

## Day 1 — 2026-12-18
**Hours worked:** 5
**Shipped today:** Initialized Next.js + TypeScript + Tailwind project (`tokentrim`), researched and verified pricing across 6 providers (18 models), implemented the deterministic sequential cost engine (`src/lib/cost-engine.ts`), built Zod-validated plain-English intake (`POST /api/intake`) with $5/day spend ceiling and manual fallback, built lead capture (`POST /api/leads`), public `/r/[id]` share page with PII stripping and dynamic `next/og` image, 14 Vitest automated tests, and GitHub Actions CI.
**Learned:** Groq's Batch API explicitly does not stack with prompt caching, and DeepSeek retired legacy `deepseek-chat`/`deepseek-reasoner` aliases in favor of `deepseek-v4-pro` and `deepseek-flash` with peak/off-peak windows—so a credible calculator cannot apply one uniform discount multiplier across all providers.
**Stuck on:** Caught a bug via unit tests where `cachingNote` checked `recommendedPrimary.minCacheTokens` while a routed Groq small model still had `minCacheTokens = 0`, producing `$0.57` caching savings when the note claimed `$0`. Fixed by aligning Groq's `minCacheTokens` to `1024` and tightening `cachingNote` conditions.
**Tomorrow:** Provision Neon Postgres + Resend + Vercel deployment, verify live LLM intake with a capped API key, and conduct Customer Conversation #1.

## Day 2 — YYYY-MM-DD
**Hours worked:** 0
**Shipped today:** [TODO: Update on Day 2 with actual commits — e.g., connected Neon Postgres, Resend email, and deployed preview URL to Vercel.]
**Learned:** [TODO]
**Stuck on:** [TODO]
**Tomorrow:** [TODO]

## Day 3 — YYYY-MM-DD
**Hours worked:** 0
**Shipped today:** [TODO: Update on Day 3 — e.g., ran Customer Conversation #1 & #2 and shipped UI/intake refinements from real user feedback.]
**Learned:** [TODO]
**Stuck on:** [TODO]
**Tomorrow:** [TODO]

## Day 4 — YYYY-MM-DD
**Hours worked:** 0
**Shipped today:** [TODO: Update on Day 4 — e.g., Lighthouse mobile audit (>=85 perf, >=90 a11y, >=90 best practices), accessibility fixes, and OG image sharing check.]
**Learned:** [TODO]
**Stuck on:** [TODO]
**Tomorrow:** [TODO]

## Day 5 — YYYY-MM-DD
**Hours worked:** 0
**Shipped today:** [TODO: Update on Day 5 — e.g., Customer Conversation #3, finalized GTM / Unit Economics / Retro edits, recorded demo video and screenshots.]
**Learned:** [TODO]
**Stuck on:** [TODO]
**Tomorrow:** [TODO]

## Day 6 — YYYY-MM-DD
**Hours worked:** 0
**Shipped today:** [TODO: Update on Day 6 — final end-to-end QA on live deployed URL, verified green CI on `main`, and submitted Google Form.]
**Learned:** [TODO]
**Stuck on:** [TODO]
**Tomorrow:** Done — ready for Round 1 review.
