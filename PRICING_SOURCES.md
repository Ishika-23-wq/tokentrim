# Pricing Sources

Every token rate, prompt-caching multiplier, and batch rule in `src/lib/pricing-catalog.ts` traces directly to official provider pricing documentation verified on **2026-12-18**.

## OpenAI
- GPT-6.2 Astra (`gpt-6.2-astra`): input $8.00 / output $40.00 per 1M tokens — https://openai.com/api/pricing — checked 2026-12-18
- GPT-6.2 Sol (`gpt-6.2-sol`): input $2.00 / output $10.00 per 1M tokens — https://openai.com/api/pricing — checked 2026-12-18
- GPT-6 Luna (`gpt-6-luna`): input $0.10 / output $0.50 per 1M tokens — https://openai.com/api/pricing — checked 2026-12-18
- Prompt caching (standard): write $10.00 / read $0.40 (Astra), write $2.50 / read $0.10 (Sol), write $0.125 / read $0.01 (Luna) per 1M tokens (min 1,024-token prefix) — https://openai.com/api/pricing — checked 2026-12-18
- Batch API: 50% off standard input, output, and cached read rates (stacks with prompt caching) — https://openai.com/api/pricing — checked 2026-12-18

## Anthropic
- Claude Opus 5.5 (`claude-opus-5-5`): input $4.00 / output $20.00 per 1M tokens — https://claude.com/pricing — checked 2026-12-18
- Claude Sonnet 5.5 (`claude-sonnet-5-5`): input $2.00 / output $10.00 per 1M tokens — https://claude.com/pricing — checked 2026-12-18
- Claude Haiku 5.5 (`claude-haiku-5-5`, ≤100K context): input $0.10 / output $0.50 per 1M tokens — https://claude.com/pricing — checked 2026-12-18
- Prompt caching (5-min TTL): write $5.00 / read $0.20 (Opus 5.5), write $2.50 / read $0.10 (Sonnet 5.5), write $0.125 / read $0.01 (Haiku 5.5) per 1M tokens (min 1,024 tokens) — https://claude.com/pricing — checked 2026-12-18
- Message Batches API: 50% off standard input, output, and prompt-caching rates (stacks multiplicatively) — https://claude.com/pricing — checked 2026-12-18

## Google (Gemini)
- Gemini 4 Carbon (`gemini-4-carbon`): input $4.00 / output $20.00 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-18
- Gemini 4 Hydrogen (`gemini-4-hydrogen`): input $1.50 / output $7.50 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-18
- Gemini 3.5 Flash-Lite (`gemini-3.5-flash-lite`): input $0.30 / output $2.50 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-18
- Context caching: read $0.20 (Carbon), $0.15 (Hydrogen), $0.03 (Flash-Lite) per 1M tokens (write billed at base input rate; explicit storage hourly fee omitted in stateless calculator assumption) — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-18
- Batch API: 50% off online input, output, and cached read rates — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-18

## Mistral AI
- Mistral Large 4 (`mistral-large-latest`, public preview): input $1.36 / output $4.18 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-18
- Mistral Small 4 (`mistral-small-latest`): input $0.15 / output $0.60 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-18
- Ministral 3 3B (`ministral-3b-2512`): input $0.10 / output $0.10 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-18
- Prompt caching: cached input billed at ~10% of standard input ($0.14 Large 4, $0.015 Small 4, $0.01 Ministral 3B) — https://mistral.ai/pricing — checked 2026-12-18
- Batch processing: 50% off standard rates — https://mistral.ai/pricing — checked 2026-12-18

## DeepSeek
- DeepSeek V4 Pro (`deepseek-v4-pro`, Peak): input $1.32 / output $3.96 per 1M tokens; cache hit $0.044 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-18
- DeepSeek Flash (`deepseek-flash`, Peak): input $0.30 / output $1.20 per 1M tokens; cache hit $0.006 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-18
- DeepSeek Flash (`deepseek-flash`, Off-Peak): input $0.15 / output $0.60 per 1M tokens; cache hit $0.003 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-18
- Note on lineup & batching: DeepSeek retired legacy `deepseek-chat` and `deepseek-reasoner` aliases in favor of `deepseek-v4-pro` and `deepseek-flash`, and applies an automatic 50% off-peak discount outside 01:00–04:00 & 06:00–10:00 UTC weekdays (modeled as the 50% async/batch-deferrable discount for peak entries, and 0% further discount for the already off-peak entry) — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-18

## Groq (Hosted Open-Weight Llama)
- Llama 3.3 70B Versatile (`llama-3.3-70b-versatile`): input $0.59 / output $0.79 per 1M tokens — https://groq.com/pricing — checked 2026-12-18
- Llama 4 Maverick 17B 128E (`meta-llama/llama-4-maverick-17b-128e-instruct`): input $0.20 / output $0.60 per 1M tokens — https://groq.com/pricing — checked 2026-12-18
- Llama 3.1 8B Instant (`llama-3.1-8b-instant`): input $0.05 / output $0.08 per 1M tokens — https://groq.com/pricing — checked 2026-12-18
- Prompt caching: 50% off cached input tokens ($0.295 / $0.10 / $0.025 per 1M) — https://groq.com/pricing — checked 2026-12-18
- Batch API: 50% off synchronous rates; **does not stack with prompt caching** per Groq Batch API documentation — https://groq.com/pricing — checked 2026-12-18
