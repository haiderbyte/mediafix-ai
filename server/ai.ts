import { z } from "zod";

export type AiProviderName = "manus" | "openai-compatible" | "ollama" | "none";

type ChatMessage = { role: "system" | "user"; content: string };

const jsonObjectSchema = z.record(z.string(), z.unknown());

function configuredProvider(): AiProviderName {
  const requested = (process.env.MEDIAFIX_AI_PROVIDER ?? "auto").trim().toLowerCase();
  if (requested === "manus" || requested === "openai-compatible" || requested === "ollama" || requested === "none") {
    return requested;
  }
  if (process.env.MANUS_API_URL && process.env.MANUS_API_KEY) return "manus";
  if (process.env.AI_API_URL && process.env.AI_API_KEY) return "openai-compatible";
  if (process.env.OLLAMA_BASE_URL) return "ollama";
  return "none";
}

function providerConfig(provider: AiProviderName) {
  if (provider === "manus") {
    return {
      name: provider,
      baseUrl: process.env.MANUS_API_URL,
      apiKey: process.env.MANUS_API_KEY,
      model: process.env.MANUS_AI_MODEL ?? "manus-default",
      usesAuth: true,
    };
  }
  if (provider === "openai-compatible") {
    return {
      name: provider,
      baseUrl: process.env.AI_API_URL,
      apiKey: process.env.AI_API_KEY,
      model: process.env.AI_MODEL ?? "gpt-4o-mini",
      usesAuth: true,
    };
  }
  if (provider === "ollama") {
    return {
      name: provider,
      baseUrl: process.env.OLLAMA_BASE_URL ?? "http://127.0.0.1:11434/v1",
      apiKey: process.env.OLLAMA_API_KEY,
      model: process.env.OLLAMA_MODEL ?? "llama3.2",
      usesAuth: Boolean(process.env.OLLAMA_API_KEY),
    };
  }
  return { name: "none" as const, baseUrl: undefined, apiKey: undefined, model: undefined, usesAuth: false };
}

export function aiStatus() {
  const provider = configuredProvider();
  const config = providerConfig(provider);
  return {
    provider,
    model: config.model ?? null,
    configured: provider !== "none" && Boolean(config.baseUrl),
    keyOnServer: Boolean(config.apiKey),
    local: provider === "ollama",
    note:
      provider === "ollama"
        ? "Ollama محلي — لا يغادر الطلب جهاز الخادم المحلي."
        : provider === "none"
          ? "لم يتم ضبط مزود AI؛ سيستخدم التطبيق قواعد الإصلاح المحلية."
          : "المفتاح محفوظ على الخادم ولا يدخل حزمة Android.",
  };
}

async function requestJson(provider: AiProviderName, messages: ChatMessage[]) {
  const config = providerConfig(provider);
  if (provider === "none" || !config.baseUrl) return null;
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (config.usesAuth && config.apiKey) headers.Authorization = `Bearer ${config.apiKey}`;
  try {
    const response = await fetch(`${config.baseUrl.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      headers,
      signal: AbortSignal.timeout(20_000),
      body: JSON.stringify({
        model: config.model,
        messages,
        temperature: 0.1,
        response_format: { type: "json_object" },
      }),
    });
    if (!response.ok) return null;
    const body = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> };
    const content = body.choices?.[0]?.message?.content;
    if (!content) return null;
    const parsed = JSON.parse(content);
    return jsonObjectSchema.parse(parsed);
  } catch {
    return null;
  }
}

export async function askAiJson(messages: ChatMessage[]) {
  const provider = configuredProvider();
  if (provider === "none") return null;
  return requestJson(provider, messages);
}
