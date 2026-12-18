import { describe, expect, it } from "vitest";
import { validateAndNormalizeIntake } from "../src/lib/intake-schema";
import { runPlainEnglishIntake } from "../src/lib/llm-intake";

describe("LLM intake schema validation & fallback", () => {
  it("parses valid fenced JSON, normalizes model aliases, and preserves inferredFields", () => {
    const llmRaw = `\`\`\`json
    {
      "lines": [
        {
          "label": "Support Bot",
          "provider": "openai",
          "modelId": "gpt-4",
          "requestsPerMonth": 40000,
          "avgInputTokens": 3500,
          "avgOutputTokens": 350,
          "taskType": "chat",
          "qualityRequirement": "good_enough",
          "repeatedPrefixShare": 0.6,
          "batchEligibleShare": 0.0,
          "inferredFields": ["avgInputTokens", "avgOutputTokens", "qualityRequirement"]
        }
      ],
      "notes": "Estimated token counts for support chat with long system prompt."
    }
    \`\`\``;

    const validated = validateAndNormalizeIntake(llmRaw);
    expect(validated.ok).toBe(true);
    if (validated.ok) {
      expect(validated.lines).toHaveLength(1);
      expect(validated.lines[0].modelId).toBe("gpt-6-2-astra");
      expect(validated.lines[0].inferredFields).toContain("avgInputTokens");
      expect(validated.lines[0].inferredFields).toContain("qualityRequirement");
    }
  });

  it("rejects malformed JSON from the LLM cleanly", () => {
    const result = validateAndNormalizeIntake("Sure! Here is your data: {broken");
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain("valid JSON");
    }
  });

  it("rejects out-of-range or invalid schema fields", () => {
    const badPayload = {
      lines: [
        {
          label: "Broken Line",
          provider: "openai",
          modelId: "gpt-6-2-astra",
          requestsPerMonth: -50,
          avgInputTokens: 500,
          avgOutputTokens: 100,
          taskType: "unknown_task",
          qualityRequirement: "good_enough",
          repeatedPrefixShare: 1.5,
          batchEligibleShare: 0,
        },
      ],
    };

    const result = validateAndNormalizeIntake(badPayload);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain("schema validation");
    }
  });

  it("falls back to manual form gracefully when AI is turned off", async () => {
    const res = await runPlainEnglishIntake(
      "We run 40k support chats on GPT-4 every month.",
      { simulateAiOff: true },
    );
    expect(res.status).toBe("fallback");
    expect(res.code).toBe("AI_DISABLED");
    expect(res.fallbackReason).toBeTruthy();
  });
});
