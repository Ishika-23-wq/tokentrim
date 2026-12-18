# Model Quality Tiers & Benchmark Sources

TokenTrim groups models into **Tier 1 (Frontier)**, **Tier 2 (Strong Mid-Tier)**, and **Tier 3 (Small / Budget)** **per task type** rather than using a single global ranking. A model that is Tier 3 for multi-step autonomous agents can still be Tier 1 for ticket classification.

Quality requirement mapping:
- `must_stay_frontier`: Eligible models must be **Tier 1** for that task type.
- `good_enough`: Eligible models must be **Tier 1 or Tier 2** for that task type.
- `cheapest_that_works`: Eligible models can be **Tier 1, Tier 2, or Tier 3** for that task type.

## Benchmark & Leaderboard Sources
- **Artificial Analysis Intelligence Index** (aggregate coding, reasoning, and agentic benchmarks): https://artificialanalysis.ai/
- **LMSYS Chatbot Arena Leaderboard** (crowdsourced blind human preference Elo): https://lmarena.ai/
- **OpenAI Model & Pricing Documentation**: https://openai.com/api/pricing
- **Anthropic Claude Model Overview**: https://claude.com/pricing
- **Google Gemini Developer Docs**: https://ai.google.dev/gemini-api/docs/pricing
- **Mistral Model Docs**: https://mistral.ai/pricing
- **DeepSeek API Docs**: https://api-docs.deepseek.com/quick_start/pricing
- **Groq Supported Models**: https://groq.com/pricing

## Quality Tier Matrix by Task Type

| Model | Chat | Classification | Summarisation | Code Gen | RAG / Q&A | Agentic | Primary Evidence |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **GPT-6.2 Astra** | 1 | 1 | 1 | 1 | 1 | 1 | Artificial Analysis top-tier reasoning & FrontierSWE; OpenAI flagship docs |
| **Claude Opus 5.5** | 1 | 1 | 1 | 1 | 1 | 1 | Artificial Analysis (~58 index) & Terminal-Bench (~66.4%); Anthropic flagship docs |
| **Gemini 4 Carbon** | 1 | 1 | 1 | 1 | 1 | 1 | Artificial Analysis (~59–62 index) & LMSYS Arena top Elo; Google flagship docs |
| **GPT-6.2 Sol** | 1 | 1 | 1 | 2 | 1 | 2 | LMSYS conversational parity with Astra at 25% of cost; OpenAI mid-tier positioning |
| **Claude Sonnet 5.5** | 1 | 1 | 1 | 1 | 1 | 2 | Anthropic coding/RAG benchmark parity; developer preference on Sonnet vs Opus |
| **Gemini 4 Hydrogen** | 1 | 1 | 1 | 2 | 1 | 2 | 1M context RAG reliability & fast chat performance; Google paid-tier docs |
| **Mistral Large 4** | 1 | 1 | 1 | 2 | 1 | 2 | 1M context generalist flagship; Mistral docs |
| **DeepSeek V4 Pro** | 1 | 1 | 1 | 1 | 1 | 2 | Strong open-weights coding/reasoning value in Artificial Analysis & DeepSeek V4 docs |
| **GPT-6 Luna** | 2 | 1 | 2 | 3 | 2 | 3 | OpenAI cost-sensitive tier; fast structured JSON/tagging, weaker multi-file SWE |
| **Claude Haiku 5.5** | 2 | 1 | 2 | 3 | 2 | 3 | Anthropic low-latency classification/triage tier; 100K standard window |
| **Gemini 3.5 Flash-Lite** | 2 | 2 | 2 | 3 | 2 | 3 | Google long-context light tier; suited to light RAG/summaries over deep code |
| **Mistral Small 4** | 2 | 1 | 2 | 3 | 2 | 3 | Mistral 256K small generalist for extraction & summarisation |
| **DeepSeek Flash** | 2 | 1 | 2 | 2 | 2 | 3 | DeepSeek-V4.1-Flash fast tier; surprisingly strong single-function code generation |
| **Llama 3.3 70B (Groq)** | 2 | 1 | 2 | 2 | 2 | 3 | Groq LPU 70B general-purpose open-weight benchmark parity with older frontier models |
| **Llama 4 Maverick (Groq)** | 2 | 1 | 2 | 3 | 2 | 3 | MoE 17B-128E instruction model; strong extraction/chat, less dependable for long agents |
| **Ministral 3 (3B)** | 3 | 2 | 3 | 3 | 3 | 3 | Edge 3B model per Mistral docs; suited only to simple classification/routing |
| **Llama 3.1 8B (Groq)** | 3 | 2 | 3 | 3 | 3 | 3 | Ultra-fast 8B LPU tier per Groq docs; reliable for binary/multi-class tagging & routing |

## Where Judgment Was Required
1. **Separating `agentic` from `chat` and `classification`:** Mid-tier models (`GPT-6.2 Sol`, `Gemini 4 Hydrogen`, `Mistral Large 4`, `DeepSeek V4 Pro`) perform near-identically to flagships on single-turn chat, summarisation, and RAG Q&A (Tier 1), yet still show higher failure rates on multi-step tool recovery and long-horizon coding agents (placed in Tier 2 for `agentic`). That prevents TokenTrim from aggressively downgrading brittle multi-step agents when a user chooses `must_stay_frontier`.
2. **Promoting small models on `classification`:** On constrained classification/extraction with structured schemas, `GPT-6 Luna`, `Claude Haiku 5.5`, `Mistral Small 4`, and `DeepSeek Flash` reliably match frontier accuracy at 2–8% of the price, so they are Tier 1 for `classification` while remaining Tier 2–3 for open-ended generation.
3. **Residency & latency exclusions:** TokenTrim surfaces `DeepSeek V4 Pro` and `DeepSeek Flash` as the cheapest Tier 1/2 options where pure token math wins, while attaching an explicit `tradeoffNote` calling out data residency so regulated US/EU teams can inspect the top 3 options and pick `Mistral Large 4` (EU) or `Claude Sonnet 5.5` instead.
