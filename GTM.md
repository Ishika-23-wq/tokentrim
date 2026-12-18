# Go-To-Market Plan — TokenTrim by Meterline

## Exact Target User
**VP of Engineering, Head of AI, or Staff Platform Engineer at a Series A–B B2B SaaS company (15–80 employees)** running 2–5 LLM features in production (support copilot, document extraction, RAG search) spending **$3,000–$30,000/month** across OpenAI or Anthropic.

## The Trigger Moment
The engineering lead opens their monthly OpenAI/Anthropic invoice—or gets a Slack message from the CFO/CEO—because LLM API spend jumped 40% after a feature rollout or customer onboarding. They immediately search Google/Perplexity/HN for: *"reduce OpenAI API bill without hurting quality"*, *"prompt caching vs model downgrade calculator"*, or *"when is LLM routing worth it"*.

## Where They Spend Time Online
- **Hacker News (`news.ycombinator.com`):** Reading Show HN engineering breakdowns and "How we cut our AI bill by X%" postmortems.
- **Communities & Discords:** Latent Space Discord (`#ai-engineering`), MLOps Community Slack (`#llm-ops`), LangChain/Vercel Discord channels, and `r/LocalLLaMA` / `r/LLMDevs`.
- **Newsletters & X:** *TLDR AI*, *Ben's Bites*, *Import AI*, *Pragmatic Engineer*, and X practitioners talking about inference economics (`@swyx`, `@simonw`, `@kyle_l_w`).

## First 100 Users in 30 Days ($0 Paid Budget)
1. **Days 1–7 — Warm Founder Network + Direct Audits (15–20 users):** Message 25 engineering leads at Series A startups directly with a 2-sentence note: *"Built a 60-second LLM bill audit that doesn't require an API key—want me to run your support + extraction numbers through it?"* Record the 3 customer conversations and refine defaults.
2. **Days 8–14 — "Show HN" + Engineering Postmortem (40–50 users):** Publish a transparent technical post (*"We audited 15 production LLM workloads—here's why caching a model you should downgrade is fake savings"*) linking directly to TokenTrim with zero email gate before results.
3. **Days 15–22 — Community Benchmarks & Reddit/Discord (20–25 users):** Share interactive pre-filled share links (`/r/...`) inside MLOps Community and Latent Space threads when engineers ask about Opus vs. Sonnet or Batch API math.
4. **Days 23–30 — Open-Graph Growth Loop (15+ users):** Every saved report generates a clean PNG savings card (`Save $18,400/yr`). Encourage users to drop their anonymized `/r/[id]` link into internal `#eng-infra` Slack channels and X threads.

## One Distribution Channel Only Meterline Could Use
**Automated "Invoice Waste Alert" inside Meterline's gateway & prospective outbound pipeline:** Meterline already inspects routed request volumes and token prefixes for existing customers and sandbox trials. Meterline can send a monthly **"Missed Savings Digest"** (and let existing champions forward a 1-click anonymized TokenTrim link to peer CTOs in their VC portfolio network) backed by real aggregate benchmarks from Meterline's live gateway traffic—something a standalone calculator without routing telemetry cannot credibly publish.

## What Good Week-1 Numbers Look Like
- **350+** unique visitors
- **140+** completed cost calculations (≥ 40% landing-to-result completion)
- **30+** saved/shared report emails (~21% of completed audits)
- **6+** qualified high-savings (`>$1,000/mo`) capacity calls booked
