import { describe, expect, it } from "vitest";

import { chooseBestModel, defaultsForProvider, maskApiKey, sortProfilesByPriority, type ByokProfile } from "../lib/ai-byok-core";

describe("MediaFix BYOK settings", () => {
  it("provides Groq defaults without a key", () => {
    const settings = defaultsForProvider("groq");
    expect(settings.baseUrl).toBe("https://api.groq.com/openai/v1");
    expect(settings.model).toBe("auto");
    expect(settings.apiKey).toBe("");
  });

  it("masks API keys for the settings field", () => {
    expect(maskApiKey("gsk_1234567890")).toBe("gsk_••••••••7890");
    expect(maskApiKey("")).toBe("");
  });

  it("chooses a general chat model instead of embeddings or vision models", () => {
    expect(chooseBestModel(["text-embedding-3-small", "llama-3.3-70b-versatile", "vision-preview"], "groq")).toBe("llama-3.3-70b-versatile");
  });

  it("sorts enabled and disabled provider profiles by priority", () => {
    const profile = (id: string, priority: number, enabled = true): ByokProfile => ({ id, label: id, enabled, priority, settings: defaultsForProvider("groq") });
    expect(sortProfilesByPriority([profile("second", 2), profile("first", 0, false), profile("middle", 1)]).map((item) => item.id)).toEqual(["first", "middle", "second"]);
  });
});
