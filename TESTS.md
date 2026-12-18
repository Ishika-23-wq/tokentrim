# Automated Tests

TokenTrim runs **14 automated tests** using Vitest across 3 test files covering deterministic cost math, lever non-double-counting, LLM intake schema validation, graceful AI-off fallback, rate limiting, $5/day spend caps, and public report PII stripping.

## How to Run

```bash
npm test
```

To run lint, TypeScript type-checking, tests, and production build checks (matching `.github/workflows/ci.yml`):

```bash
npm run lint && npm run typecheck && npm test && npm run build
```

## Test Inventory

### 1. `tests/cost-engine.test.ts` (7 tests)
- **Catalog coverage (`includes all 6 required providers with flagship, mid, and smallest models`):** Verifies OpenAI, Anthropic, Google, Mistral, DeepSeek, and Groq each expose flagship, mid-tier, and smallest models (18 models total).
- **Baseline pricing accuracy (`computes exact baseline monthly cost from published per-token rates`):** Verifies `computeUnoptimizedMonthlyCost` against manual token arithmetic (`gpt-6-2-astra` at 100k req/mo × 2,000 in / 500 out = $3,600.00).
- **No double-counting proof (`never double-counts caching or batch savings on a downgraded model`):** Proves sequential waterfall accounting (`downgrade + routing + caching + batch === baseline - optimizedSelfServe`), confirms total savings never exceed baseline, and verifies caching is computed on the downgraded target model rather than the replaced expensive baseline model.
- **Quality floor enforcement (`respects must_stay_frontier quality floor and never downgrades to Tier 2/3`):** Confirms `must_stay_frontier` on `agentic` tasks strictly restricts both primary recommendation and Top 3 options to Tier 1 models.
- **Minimum cache token threshold (`applies $0 caching savings when repeated prefix is below provider minCacheTokens`):** Verifies 500 repeated prefix tokens (< 1,024 minimum) produce `$0` caching savings and an explanatory note.
- **Provider batch/cache non-stacking (`does not stack batch discount with prompt caching on Groq Llama models`):** Verifies Groq's 50% batch discount replaces rather than stacks with prompt caching (`$140` baseline -> `$70` at 100% batch).
- **Honest savings thresholds (`identifies high-savings (>$1k/mo) and already-lean (<$50/mo) tiers honestly`):** Confirms `savingsTier` switches cleanly between `"high"` (surfacing Meterline) and `"already_lean"` (surfacing price-drop alerts without inventing savings).

### 2. `tests/intake-validation.test.ts` (4 tests)
- **Valid JSON & alias normalization (`parses valid fenced JSON, normalizes model aliases, and preserves inferredFields`):** Strips markdown fences, normalizes `"gpt-4"` -> `"gpt-6-2-astra"`, and preserves `inferredFields`.
- **Malformed JSON rejection (`rejects malformed JSON from the LLM cleanly`):** Ensures invalid syntax returns `{ ok: false }` cleanly.
- **Out-of-bounds schema rejection (`rejects out-of-range or invalid schema fields`):** Rejects negative request counts, unknown `taskType`, and `repeatedPrefixShare > 1`.
- **Graceful AI-off fallback (`falls back to manual form gracefully when AI is turned off`):** Verifies `runPlainEnglishIntake(..., { simulateAiOff: true })` returns a clean manual fallback state.

### 3. `tests/safety-and-privacy.test.ts` (3 tests)
- **IP rate limiting (`enforces per-IP rate limiting within a window`):** Verifies requests beyond the hourly IP cap are rejected with `allowed: false`.
- **Hard $5/day LLM budget cap (`caps daily LLM budget at <= $5/day and blocks reservations once exhausted`):** Proves `getDailyLlmBudgetUsd()` never exceeds `$5.00` even if env is set to `50`, and `reserveDailyLlmBudget()` blocks further spend once exhausted.
- **Public URL PII stripping (`strips email and companyName from public shareable report records`):** Persists a lead with email and company name via `saveLeadReport()`, reloads via `getPublicReportById()`, and asserts neither field appears anywhere in the serialized public payload.
