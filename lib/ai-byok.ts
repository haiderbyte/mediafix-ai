import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import {
  BYOK_PROVIDERS,
  DEFAULT_BYOK_SETTINGS,
  chooseBestModel,
  defaultsForProvider,
  maskApiKey,
  sortProfilesByPriority,
  type ByokProfile,
  type ByokProvider,
  type ByokSettings,
} from "./ai-byok-core";

export { chooseBestModel, defaultsForProvider, maskApiKey } from "./ai-byok-core";
export type { ByokProfile, ByokProvider, ByokSettings } from "./ai-byok-core";

const STORAGE_KEY = "mediafix.byok.ai.v2";
const LEGACY_STORAGE_KEY = "mediafix.byok.ai.v1";

async function readValue(key = STORAGE_KEY) {
  if (Platform.OS === "web") return AsyncStorage.getItem(key);
  return SecureStore.getItemAsync(key);
}

async function writeValue(value: string, key = STORAGE_KEY) {
  if (Platform.OS === "web") return AsyncStorage.setItem(key, value);
  return SecureStore.setItemAsync(key, value, { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
}

function isProvider(value: unknown): value is ByokProvider {
  return typeof value === "string" && BYOK_PROVIDERS.some((item) => item.id === value);
}

function normalizeSettings(value: unknown): ByokSettings {
  const parsed = (value ?? {}) as Partial<ByokSettings>;
  const provider = isProvider(parsed.provider) ? parsed.provider : DEFAULT_BYOK_SETTINGS.provider;
  const defaults = defaultsForProvider(provider);
  return {
    provider,
    apiKey: typeof parsed.apiKey === "string" ? parsed.apiKey : "",
    baseUrl: typeof parsed.baseUrl === "string" ? parsed.baseUrl : defaults.baseUrl,
    model: typeof parsed.model === "string" ? parsed.model : defaults.model,
  };
}

export async function loadByokProfiles(): Promise<ByokProfile[]> {
  try {
    const current = await readValue();
    if (current) {
      const parsed = JSON.parse(current) as unknown;
      if (Array.isArray(parsed)) {
        return parsed.filter(Boolean).map((profile, index) => {
          const item = profile as Partial<ByokProfile>;
          return {
            id: typeof item.id === "string" ? item.id : `provider-${index + 1}`,
            label: typeof item.label === "string" ? item.label : `مزود ${index + 1}`,
            settings: normalizeSettings(item.settings),
            enabled: item.enabled !== false,
            priority: typeof item.priority === "number" ? item.priority : index,
          };
        }).sort((a, b) => a.priority - b.priority);
      }
    }
    const legacy = await readValue(LEGACY_STORAGE_KEY);
    if (legacy) {
      const profile: ByokProfile = { id: "legacy-primary", label: "المزود الأساسي", settings: normalizeSettings(JSON.parse(legacy)), enabled: true, priority: 0 };
      await saveByokProfiles([profile]);
      return [profile];
    }
  } catch {
    // Return an empty list so local rules/server fallback can continue working.
  }
  return [];
}

export async function saveByokProfiles(profiles: ByokProfile[]) {
  await writeValue(JSON.stringify(profiles.map((profile, index) => ({ ...profile, priority: index }))));
}

export async function upsertByokProfile(settings: ByokSettings, label?: string) {
  const profiles = await loadByokProfiles();
  const existingIndex = profiles.findIndex((profile) => profile.settings.provider === settings.provider);
  const next: ByokProfile = {
    id: existingIndex >= 0 ? profiles[existingIndex].id : `${settings.provider}-${Date.now()}`,
    label: label?.trim() || BYOK_PROVIDERS.find((item) => item.id === settings.provider)?.label || settings.provider,
    settings,
    enabled: true,
    priority: existingIndex >= 0 ? profiles[existingIndex].priority : profiles.length,
  };
  if (existingIndex >= 0) profiles[existingIndex] = next;
  else profiles.push(next);
  await saveByokProfiles(profiles);
  return profiles;
}

export async function setByokProfileEnabled(id: string, enabled: boolean) {
  const profiles = await loadByokProfiles();
  await saveByokProfiles(profiles.map((profile) => profile.id === id ? { ...profile, enabled } : profile));
}

export const setProfileEnabled = setByokProfileEnabled;

export async function removeByokProfile(id: string) {
  const profiles = await loadByokProfiles();
  await saveByokProfiles(profiles.filter((profile) => profile.id !== id));
}

export { sortProfilesByPriority };

export async function loadByokSettings(): Promise<ByokSettings> {
  return (await loadByokProfiles())[0]?.settings ?? DEFAULT_BYOK_SETTINGS;
}

export async function saveByokSettings(settings: ByokSettings) {
  await upsertByokProfile(settings);
}

function requestHeaders(settings: ByokSettings) {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (settings.apiKey) headers.Authorization = `Bearer ${settings.apiKey}`;
  return headers;
}

export async function fetchAvailableModels(settings: ByokSettings) {
  if (!settings.baseUrl || (!settings.apiKey && settings.provider !== "ollama" && settings.provider !== "lm-studio")) return [];
  const response = await fetch(`${settings.baseUrl.replace(/\/$/, "")}/models`, { headers: requestHeaders(settings), signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw new Error(`تعذر قراءة نماذج الحساب (${response.status})`);
  const body = (await response.json()) as { data?: Array<{ id?: string }> };
  return (body.data ?? []).map((item) => item.id).filter((id): id is string => Boolean(id));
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

async function askWithProfile(profile: ByokProfile, input: { url?: string; error?: string; format: "video" | "audio" }) {
  const settings = profile.settings;
  if (!settings.apiKey && settings.provider !== "ollama" && settings.provider !== "lm-studio") return null;
  if (!settings.baseUrl) return null;
  let model = settings.model;
  if (model === "auto" || !model) {
    const models = await fetchAvailableModels(settings);
    model = chooseBestModel(models, settings.provider) ?? "llama-3.3-70b-versatile";
  }
  const response = await fetch(`${settings.baseUrl.replace(/\/$/, "")}/chat/completions`, {
    method: "POST",
    headers: requestHeaders(settings),
    signal: AbortSignal.timeout(20_000),
    body: JSON.stringify({
      model,
      temperature: 0.1,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: "أنت مساعد دعم تقني لتطبيق MediaFix AI. أعد JSON فقط. لا تقترح تجاوز DRM أو الحسابات الخاصة أو الحماية." },
        { role: "user", content: JSON.stringify({ task: "classify_media_download_error", input: { url: input.url ?? "", error: input.error ?? "", format: input.format }, expected: { title: "Arabic short title", summary: "Arabic explanation", steps: ["Arabic actionable steps"], retryable: true, suggestedCommand: null } }) },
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

export async function askByokRepair(input: { url?: string; error?: string; format: "video" | "audio" }) {
  const profiles = (await loadByokProfiles()).filter((profile) => profile.enabled).sort((a, b) => a.priority - b.priority);
  for (const profile of profiles) {
    try {
      const result = await askWithProfile(profile, input);
      if (result) return result;
    } catch {
      // Automatic fallback: continue silently with the next enabled provider.
    }
  }
  return null;
}
