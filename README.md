# TokenTrim by Meterline

**TokenTrim** is a free LLM API cost optimizer that audits multi-line production AI workloads across six providers and recommends exact, defensible savings from model downgrades, complexity routing, prompt caching, batch pricing, and Meterline committed capacity. Built for founders, VPs of Engineering, and staff engineers who pick a frontier model at launch and never revisit their API bill.

- **Live Deployed URL:** `[TODO: Add Vercel/Netlify deployed URL after deploying]`
- **Demo Video:** `[TODO: Add 1-2 min Loom/YouTube demo video link]`

## Screenshots
1. **Plain-English Intake & Review Form** (`docs/screenshots/01-intake-workbench.png`)
   ![Plain-English Intake and Workbench](docs/screenshots/01-intake-workbench.png)
2. **Instant Cost Breakdown, Waterfall Chart & Top 3 Options** (`docs/screenshots/02-shared-report.png`)
   ![Shared Report Breakdown](docs/screenshots/02-shared-report.png)
3. **Dynamic Open Graph Social Share Card (`/r/[id]/opengraph-image`)** (`docs/screenshots/03-og-card.png`)
   ![Dynamic Open Graph Card](docs/screenshots/03-og-card.png)

## Quick Start (Local Development)

### 1. Install & Run
```bash
npm install
cp .env.example .env.local
npm run dev
```
Open `http://localhost:3000`. Without any external keys configured, the calculator, manual workload builder, SQLite local report storage (`.data/tokentrim.db`), and shareable `/r/[id]` pages + OG image generator all work out of the box, while AI intake demonstrates its graceful fallback to the manual form.

### 2. Environment Variables
| Variable | Required? | Purpose |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_APP_URL` | Prod | Canonical origin for share links and OG metadata (e.g. `https://tokentrim.vercel.app`) |
| `OPENAI_API_KEY` / `ANTHROPIC_API_KEY` / `GEMINI_API_KEY` | Optional | Enables live plain-English extraction on `POST /api/intake` (set any one; falls back to manual mode if unset) |
| `DAILY_LLM_BUDGET_USD` | Optional | Global daily cap in USD for AI intake (clamped at a hard `$5.00/day` maximum) |
| `DISABLE_AI_INTAKE` | Optional | Set `"true"` to force AI-off manual mode |
| `DATABASE_URL` | Prod | Neon / Postgres connection string (uses `schema.sql`; falls back to `.data/tokentrim.db` locally) |
| `RESEND_API_KEY` | Optional | Sends transactional email with report link on lead capture |
| `RESEND_FROM_EMAIL` | Optional | Verified sender address for Resend |

### 3. Tests & CI Checks
```bash
npm run lint
npm run typecheck
npm test
npm run build
```

### 4. Deploy to Vercel
1. Create a Neon Postgres database and run `schema.sql` (or let the first request auto-create `lead_reports` and `daily_llm_spend`).
2. Import this GitHub repo into Vercel and set `DATABASE_URL`, `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `NEXT_PUBLIC_APP_URL`, and one LLM key (`OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, or `GEMINI_API_KEY`) with `DAILY_LLM_BUDGET_USD=5`.
3. Deploy — Vercel automatically builds Next.js App Router, `/r/[id]` SSR routes, and `next/og` PNG cards.

## Decisions (5 Trade-offs Made & Why)

1. **Sequential lever waterfall instead of additive per-lever savings:** Summing "40% downgrade + 90% caching + 50% batch" independently regularly produces >100% fake savings. Applying Downgrade -> Routing -> Caching -> Batch strictly in order on remaining spend guarantees `sum(levers) === baseline - optimized` and never credits caching savings on a model we just recommended replacing.
2. **Task-specific quality tiers instead of a single global model ranking:** Small models like `GPT-6 Luna` and `Claude Haiku 5.5` match frontier models on ticket `classification` while lagging badly on multi-step `agentic` coding. Storing a `qualityByTask` matrix per model prevents unsafe downgrades on agents without leaving easy money on the table for classification pipelines.
3. **LLM isolated to a single JSON intake boundary with mandatory human review:** Keeping AI completely out of the cost math ensures 100% reproducibility and auditability. Marking LLM-estimated numbers with `Inferred` badges before calculation builds engineer trust and keeps worst-case AI spend capped at `$5/day`.
4. **Zero-dependency HTML/SVG lever chart instead of Recharts:** A full charting library adds client JS overhead on mobile for a single 5-bar waterfall. Custom semantic HTML/CSS bars render instantaneously, work cleanly with screen readers, and help hit Lighthouse Mobile targets (`>=85` Perf, `>=90` Accessibility).
5. **Dual-mode storage (`@neondatabase/serverless` + `node:sqlite` fallback):** Real Postgres (`DATABASE_URL`) handles production durability and serverless concurrency, while Node's built-in SQLite lets evaluators and CI run full end-to-end persistence and PII-stripping tests locally with zero external credentials.
