import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import { DEFAULT_BYOK_SETTINGS, defaultsForProvider, maskApiKey, type ByokProvider, type ByokSettings } from "./ai-byok-core";

export { defaultsForProvider, maskApiKey } from "./ai-byok-core";
export type { ByokProvider, ByokSettings } from "./ai-byok-core";

const STORAGE_KEY = "mediafix.byok.ai.v1";
async function readValue() {
  if (Platform.OS === "web") return AsyncStorage.getItem(STORAGE_KEY);
  return SecureStore.getItemAsync(STORAGE_KEY);
}

async function writeValue(value: string) {
  if (Platform.OS === "web") return AsyncStorage.setItem(STORAGE_KEY, value);
  return SecureStore.setItemAsync(STORAGE_KEY, value, { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
}

export async function loadByokSettings(): Promise<ByokSettings> {
  try {
    const raw = await readValue();
    if (!raw) return DEFAULT_BYOK_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<ByokSettings>;
    const provider = parsed.provider && parsed.provider in { groq: true, "openai-compatible": true, ollama: true } ? parsed.provider : DEFAULT_BYOK_SETTINGS.provider;
    const defaults = defaultsForProvider(provider);
    return {
      provider,
      apiKey: typeof parsed.apiKey === "string" ? parsed.apiKey : "",
      baseUrl: typeof parsed.baseUrl === "string" ? parsed.baseUrl : defaults.baseUrl,
      model: typeof parsed.model === "string" ? parsed.model : defaults.model,
    };
  } catch {
    return DEFAULT_BYOK_SETTINGS;
  }
}

export async function saveByokSettings(settings: ByokSettings) {
  await writeValue(JSON.stringify(settings));
}

export type ByokRepairResult = {
  source: "ai";
  severity: "info" | "warning" | "error";
  title: string;
  summary: string;
  steps: string[];
  retryable: boolean;
  suggestedCommand: string | null;
};

export async function askByokRepair(input: { url?: string; error?: string; format: "video" | "audio" }) {
  const settings = await loadByokSettings();
  if (!settings.apiKey && settings.provider !== "ollama") return null;
  if (!settings.baseUrl || !settings.model) return null;

  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (settings.apiKey) headers.Authorization = `Bearer ${settings.apiKey}`;
  const response = await fetch(`${settings.baseUrl.replace(/\/$/, "")}/chat/completions`, {
    method: "POST",
    headers,
    signal: AbortSignal.timeout(20_000),
    body: JSON.stringify({
      model: settings.model,
      temperature: 0.1,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: "أنت مساعد دعم تقني لتطبيق MediaFix AI. أعد JSON فقط. لا تقترح تجاوز DRM أو الحسابات الخاصة أو الحماية." },
        {
          role: "user",
          content: JSON.stringify({
            task: "classify_media_download_error",
            input: { url: input.url ?? "", error: input.error ?? "", format: input.format },
            expected: { title: "Arabic short title", summary: "Arabic explanation", steps: ["Arabic actionable steps"], retryable: true, suggestedCommand: null },
          }),
        },
      ],
    }),
  });
  if (!response.ok) throw new Error(`BYOK request failed (${response.status})`);
  const body = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> };
  const content = body.choices?.[0]?.message?.content;
  if (!content) throw new Error("لم يُرجع المزود نتيجة صالحة.");
  const parsed = JSON.parse(content) as Partial<ByokRepairResult>;
  if (!parsed.title || !parsed.summary || !Array.isArray(parsed.steps)) throw new Error("استجابة المزود ليست بصيغة الإصلاح المتوقعة.");
  return {
    source: "ai" as const,
    severity: parsed.severity === "error" || parsed.severity === "warning" ? parsed.severity : "info",
    title: String(parsed.title),
    summary: String(parsed.summary),
    steps: parsed.steps.slice(0, 4).map(String),
    retryable: parsed.retryable !== false,
    suggestedCommand: parsed.suggestedCommand ? String(parsed.suggestedCommand) : null,
  } satisfies ByokRepairResult;
}
