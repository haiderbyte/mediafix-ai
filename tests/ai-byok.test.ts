import { describe, expect, it } from "vitest";

import { defaultsForProvider, maskApiKey } from "../lib/ai-byok-core";

describe("MediaFix BYOK settings", () => {
  it("provides Groq defaults without a key", () => {
    const settings = defaultsForProvider("groq");
    expect(settings.baseUrl).toBe("https://api.groq.com/openai/v1");
    expect(settings.model).toBe("llama-3.3-70b-versatile");
    expect(settings.apiKey).toBe("");
  });

  it("masks API keys for the settings field", () => {
    expect(maskApiKey("gsk_1234567890")).toBe("gsk_••••••••7890");
    expect(maskApiKey("")).toBe("");
  });
});
