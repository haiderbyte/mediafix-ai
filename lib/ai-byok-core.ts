export type ByokProvider =
  | "groq"
  | "openai"
  | "openrouter"
  | "together"
  | "fireworks"
  | "deepseek"
  | "mistral"
  | "xai"
  | "cerebras"
  | "sambanova"
  | "openai-compatible"
  | "ollama"
  | "lm-studio";

export type ByokSettings = {
  provider: ByokProvider;
  apiKey: string;
  baseUrl: string;
  model: string;
};

export type ByokProfile = {
  id: string;
  label: string;
  settings: ByokSettings;
  enabled: boolean;
  priority: number;
};

export function sortProfilesByPriority(profiles: ByokProfile[]) {
  return [...profiles].sort((a, b) => a.priority - b.priority);
}

export type ProviderOption = { id: ByokProvider; label: string; baseUrl: string; model: string; local?: boolean };

export const BYOK_PROVIDERS: ProviderOption[] = [
  { id: "groq", label: "Groq Cloud", baseUrl: "https://api.groq.com/openai/v1", model: "auto" },
  { id: "openai", label: "OpenAI", baseUrl: "https://api.openai.com/v1", model: "auto" },
  { id: "openrouter", label: "OpenRouter", baseUrl: "https://openrouter.ai/api/v1", model: "auto" },
  { id: "together", label: "Together AI", baseUrl: "https://api.together.xyz/v1", model: "auto" },
  { id: "fireworks", label: "Fireworks AI", baseUrl: "https://api.fireworks.ai/inference/v1", model: "auto" },
  { id: "deepseek", label: "DeepSeek", baseUrl: "https://api.deepseek.com/v1", model: "auto" },
  { id: "mistral", label: "Mistral AI", baseUrl: "https://api.mistral.ai/v1", model: "auto" },
  { id: "xai", label: "xAI Grok", baseUrl: "https://api.x.ai/v1", model: "auto" },
  { id: "cerebras", label: "Cerebras", baseUrl: "https://api.cerebras.ai/v1", model: "auto" },
  { id: "sambanova", label: "SambaNova", baseUrl: "https://api.sambanova.ai/v1", model: "auto" },
  { id: "openai-compatible", label: "OpenAI-compatible مخصص", baseUrl: "https://api.example.com/v1", model: "auto" },
  { id: "ollama", label: "Ollama محلي", baseUrl: "http://127.0.0.1:11434/v1", model: "auto", local: true },
  { id: "lm-studio", label: "LM Studio محلي", baseUrl: "http://127.0.0.1:1234/v1", model: "auto", local: true },
];

const providerDefaults = Object.fromEntries(BYOK_PROVIDERS.map((provider) => [provider.id, provider])) as Record<ByokProvider, ProviderOption>;

export const DEFAULT_BYOK_SETTINGS: ByokSettings = {
  provider: "groq",
  baseUrl: providerDefaults.groq.baseUrl,
  model: providerDefaults.groq.model,
  apiKey: "",
};

export function defaultsForProvider(provider: ByokProvider) {
  return { provider, baseUrl: providerDefaults[provider].baseUrl, model: providerDefaults[provider].model, apiKey: "" } satisfies ByokSettings;
}

export function providerOption(provider: ByokProvider) {
  return providerDefaults[provider];
}

export function chooseBestModel(models: string[], provider: ByokProvider) {
  if (!models.length) return null;
  const scored = models.map((id) => {
    const name = id.toLowerCase();
    let score = 0;
    if (/instruct|chat|reason|general|versatile/.test(name)) score += 5;
    if (/llama|qwen|gpt|mistral|deepseek|mixtral|gemma|command|sonar|grok/.test(name)) score += 3;
    if (/vision|embed|audio|tts|whisper|image|moderation|guard|safety/.test(name)) score -= 8;
    if (/70b|72b|405b|large|pro|max/.test(name)) score += 2;
    if (provider === "groq" && /versatile|llama-3\.3|qwen/.test(name)) score += 4;
    if (provider === "ollama" && /llama3|qwen|mistral/.test(name)) score += 4;
    return { id, score };
  });
  return scored.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id))[0]?.id ?? models[0];
}

export function maskApiKey(apiKey: string) {
  if (!apiKey) return "";
  if (apiKey.length < 8) return "••••••••";
  return `${apiKey.slice(0, 4)}••••••••${apiKey.slice(-4)}`;
}
