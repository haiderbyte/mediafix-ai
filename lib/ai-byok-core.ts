export type ByokProvider = "groq" | "openai-compatible" | "ollama";

export type ByokSettings = {
  provider: ByokProvider;
  apiKey: string;
  baseUrl: string;
  model: string;
};

const providerDefaults: Record<ByokProvider, Omit<ByokSettings, "apiKey">> = {
  groq: { provider: "groq", baseUrl: "https://api.groq.com/openai/v1", model: "llama-3.3-70b-versatile" },
  "openai-compatible": { provider: "openai-compatible", baseUrl: "https://api.openai.com/v1", model: "gpt-4o-mini" },
  ollama: { provider: "ollama", baseUrl: "http://127.0.0.1:11434/v1", model: "llama3.2" },
};

export const DEFAULT_BYOK_SETTINGS: ByokSettings = {
  ...providerDefaults.groq,
  apiKey: "",
};

export function defaultsForProvider(provider: ByokProvider) {
  return { ...providerDefaults[provider], apiKey: "" } satisfies ByokSettings;
}

export function maskApiKey(apiKey: string) {
  if (!apiKey) return "";
  if (apiKey.length < 8) return "••••••••";
  return `${apiKey.slice(0, 4)}••••••••${apiKey.slice(-4)}`;
}
