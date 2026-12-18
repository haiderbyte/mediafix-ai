import AsyncStorage from "@react-native-async-storage/async-storage";

export type MediaHistoryItem = {
  id: string;
  url: string;
  provider:
    | "youtube"
    | "instagram"
    | "tiktok"
    | "facebook"
    | "x"
    | "reddit"
    | "twitch"
    | "soundcloud"
    | "pinterest"
    | "snapchat"
    | "vimeo"
    | "dailymotion"
    | "streamable"
    | "mixcloud";
  format: "video" | "audio";
  status: "ready" | "downloaded" | "failed";
  createdAt: string;
};

const STORAGE_KEY = "mediafix.history.v1";

export async function readMediaHistory(): Promise<MediaHistoryItem[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as MediaHistoryItem[]).slice(0, 20) : [];
  } catch {
    return [];
  }
}

export async function addMediaHistory(item: Omit<MediaHistoryItem, "id" | "createdAt">) {
  const current = await readMediaHistory();
  const next: MediaHistoryItem = {
    ...item,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    createdAt: new Date().toISOString(),
  };
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify([next, ...current].slice(0, 20)));
  return next;
}

export async function clearMediaHistory() {
  await AsyncStorage.removeItem(STORAGE_KEY);
}
