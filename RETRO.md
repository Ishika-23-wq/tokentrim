# Retrospective — TokenTrim by Meterline

## 1. The hardest bug you hit, and how you found it
The trickiest bug was a silent inconsistency between our prompt-caching math and its explanatory copy when routing and caching interacted. In an early pass of `evaluateWorkloadLine()` (`src/lib/cost-engine.ts`), a classification line with a 500-token repeated prefix was configured on a provider with a `1,024`-token minimum cache threshold. Our unit test (`applies $0 caching savings when repeated prefix is below provider minCacheTokens`) failed unexpectedly: `cachingSavings` came back as `$0.57` instead of `$0`, while `cachingNote` simultaneously told the user *"Repeated prefix (~500 tokens) is below the 1,024-token minimum cache threshold, so $0 caching savings were counted."*

I suspected a rounding or prefix-share multiplication bug first, then traced the waterfall step by step. The culprit was that Step 1 downgraded the line to a cheaper model whose `minCacheTokens` was configured as `0`, and Step 3 evaluated caching per active model while `cachingNote` only inspected `recommendedPrimary.minCacheTokens` without checking whether caching actually fired on either branch. Fixing `minCacheTokens` for Groq models to `1024` and checking `primaryWithCache.cachingApplied || smallWithCache.cachingApplied` made the math and explanation agree completely.

## 2. A decision you reversed during the week
Initially, I considered using a charting library (Recharts) for the lever breakdown chart and bundling a client-side ORM/SDK for database access. Mid-build, I reversed both decisions. Recharts adds substantial client JavaScript for a single horizontal bar comparison, which directly hurts Lighthouse mobile performance scores on cold loads from Hacker News or X. Replacing it with a zero-dependency responsive bar component (`src/components/LeverWaterfallChart.tsx`) using `tabular-nums` and semantic ARIA attributes eliminated the bundle overhead while making screen-reader support cleaner.

Similarly, instead of locking tests and local development behind a mandatory cloud database connection, I kept `@neondatabase/serverless` for production Postgres when `DATABASE_URL` is present and paired it with Node's built-in `node:sqlite` (`DatabaseSync`) for zero-config local runs and Vitest integration tests. That let us test real SQL persistence and PII stripping locally without mocking away the database layer.

## 3. How your intake prompt evolved
Early versions of `INTAKE_SYSTEM_PROMPT` gave vague instructions to *"estimate reasonable token counts"* when users omitted them. Testing the assignment's exact example prompt—*"We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets"*—broke the calculator's value proposition in two ways:
1. The model estimated `avgInputTokens: 700` and `repeatedPrefixShare: 0.15` for `"long system prompt"`, which fell below the 1,024-token caching floor and hid real prompt-caching savings.
2. It occasionally emitted `"gpt-4o"` instead of a catalog ID, triggering unnecessary Zod validation failures.

I fixed this by adding concrete token-range anchors directly in `INTAKE_SYSTEM_PROMPT` (`3500–6000` input tokens and `0.55–0.75` prefix share when `"long system prompt"` or `"RAG"` appears, `batchEligibleShare: 1.0` when `"nightly"` appears), requiring an explicit `inferredFields` array for UI badges, and adding a deterministic `MODEL_ALIAS_MAP` in `src/lib/intake-schema.ts`.

## 4. How you used AI coding tools
I used Antigravity (AI coding assistant) for initial project scaffolding, web-searching late-2026 provider pricing pages, drafting React form markup, and accelerating Vitest boilerplate. Where I explicitly **did not** trust AI blindly was on lever-interaction arithmetic, pricing numbers, and ESLint/Next.js 16 edge cases—every price was cross-checked against retrieved pricing pages, and every waterfall invariant was verified with deterministic unit tests.

One concrete mistake I caught during verification: the initial `eslint.config.mjs` used `@eslint/eslintrc`'s `FlatCompat` wrapper with `eslint-config-next`, which crashed with a circular JSON error under ESLint 9 + Next 16.1.1, and `localStorage` restoration inside `useEffect` tripped React 19's `set-state-in-effect` lint rule. Inspecting `node_modules/eslint-config-next/package.json` directly showed Next 16 exports native flat configs (`eslint-config-next/core-web-vitals`), which resolved both issues cleanly. *(Note: Update this section if you encounter additional deployment/interview lessons on Days 2–6.)*

## 5. Self-rating (1 to 10)
- **Discipline: 7/10** — Built a clean, tested foundation early on Day 1; final score depends on sustaining daily commits, deploying live, and completing all three real customer interviews across Days 2–6.
- **Code quality: 8/10** — Strict TypeScript, cleanly separated pure cost engine, Zod boundary validation, and 14 passing tests covering edge cases and privacy.
- **Design sense: 8/10** — High-contrast editorial layout with `Inferred` badges, accessible form labels, tabular currency formatting, and honest low-savings messaging.
- **Problem-solving: 8/10** — Caught and resolved caching/routing interaction edge cases and Next 16 / React 19 lint constraints systematically.
- **Product thinking: 8/10** — Avoided fake savings on lean stacks, deferred email capture until after results, and tied GTM/unit economics directly to Meterline's net margin rather than pass-through API spend.
