export type UpdateStatus =
  | { state: "loading" }
  | { state: "available"; version: string; url: string; publishedAt: string | null }
  | { state: "current"; version: string; url: string | null }
  | { state: "no-release"; message: string }
  | { state: "error"; message: string };

export const CURRENT_VERSION = "1.0.0";
const RELEASE_URL = "https://api.github.com/repos/haiderbyte/mediafix-ai/releases/latest";

function normalizeVersion(value: string) {
  return value.trim().replace(/^v/i, "");
}

function isNewer(latest: string, current: string) {
  const left = normalizeVersion(latest).split(".").map((part) => Number.parseInt(part, 10) || 0);
  const right = normalizeVersion(current).split(".").map((part) => Number.parseInt(part, 10) || 0);
  for (let index = 0; index < Math.max(left.length, right.length); index += 1) {
    if ((left[index] ?? 0) !== (right[index] ?? 0)) return (left[index] ?? 0) > (right[index] ?? 0);
  }
  return false;
}

export async function checkForUpdates(currentVersion = CURRENT_VERSION): Promise<UpdateStatus> {
  try {
    const response = await fetch(RELEASE_URL, { headers: { Accept: "application/vnd.github+json" }, signal: AbortSignal.timeout(10_000) });
    if (response.status === 404) return { state: "no-release", message: "لا يوجد Release منشور بعد؛ افحص المستودع يدويًا أو انشر أول إصدار." };
    if (!response.ok) throw new Error(`GitHub HTTP ${response.status}`);
    const release = await response.json() as { tag_name?: string; html_url?: string; published_at?: string };
    const version = release.tag_name?.trim();
    if (!version || !release.html_url) return { state: "no-release", message: "لم يجد الفحص Release مكتملًا في المستودع." };
    if (isNewer(version, currentVersion)) return { state: "available", version, url: release.html_url, publishedAt: release.published_at ?? null };
    return { state: "current", version, url: release.html_url };
  } catch (error) {
    return { state: "error", message: error instanceof Error ? error.message : "تعذر فحص تحديثات GitHub." };
  }
}
