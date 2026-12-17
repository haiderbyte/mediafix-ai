import { execFile, spawn } from "node:child_process";
import { access, constants } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

import { TRPCError } from "@trpc/server";
import { z } from "zod";

const execFileAsync = promisify(execFile);

export const mediaUrlSchema = z.string().trim().min(8).max(2048);
export const mediaFormatSchema = z.enum(["video", "audio"]);

export type MediaProvider = "youtube" | "instagram" | "tiktok";
export type MediaKind = "video" | "reel" | "short" | "post" | "unknown";

export type MediaInspection = {
  url: string;
  provider: MediaProvider;
  host: string;
  kind: MediaKind;
  title: string;
  downloadReady: boolean;
  note: string;
};

const providerHosts: Record<MediaProvider, string[]> = {
  youtube: ["youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be", "music.youtube.com"],
  instagram: ["instagram.com", "www.instagram.com", "instagr.am"],
  tiktok: ["tiktok.com", "www.tiktok.com", "vm.tiktok.com", "vt.tiktok.com"],
};

function normalizedInput(rawUrl: string) {
  const candidate = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    throw new TRPCError({ code: "BAD_REQUEST", message: "الرابط غير صالح. ألصق رابطًا كاملًا يبدأ بـ https://" });
  }
  if (!["http:", "https:"].includes(parsed.protocol)) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "نقبل روابط HTTP وHTTPS فقط." });
  }
  parsed.hash = "";
  return parsed;
}

function hostMatches(host: string, allowedHost: string) {
  return host === allowedHost || host.endsWith(`.${allowedHost}`);
}

export function detectProvider(rawUrl: string): { url: URL; provider: MediaProvider } {
  const url = normalizedInput(rawUrl);
  const host = url.hostname.toLowerCase();
  const provider = (Object.keys(providerHosts) as MediaProvider[]).find((key) =>
    providerHosts[key].some((allowed) => hostMatches(host, allowed)),
  );
  if (!provider) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "هذا المصدر غير مدعوم حاليًا. استخدم رابطًا عامًا من YouTube أو Instagram أو TikTok.",
    });
  }
  return { url, provider };
}

function detectKind(pathname: string, provider: MediaProvider): MediaKind {
  const path = pathname.toLowerCase();
  if (provider === "youtube" && (path.includes("/shorts/") || path.includes("/short/"))) return "short";
  if (provider === "instagram" && (path.includes("/reel") || path.includes("/reels"))) return "reel";
  if (path.includes("/video") || path.includes("/watch")) return "video";
  if (path.includes("/p/") || path.includes("/post")) return "post";
  return "unknown";
}

export function inspectMedia(rawUrl: string): MediaInspection {
  const { url, provider } = detectProvider(rawUrl);
  const kind = detectKind(url.pathname, provider);
  const labels: Record<MediaProvider, string> = {
    youtube: "YouTube",
    instagram: "Instagram",
    tiktok: "TikTok",
  };
  const kindLabel: Record<MediaKind, string> = {
    video: "فيديو",
    reel: "ريلز",
    short: "Short",
    post: "منشور",
    unknown: "محتوى",
  };
  return {
    url: url.toString(),
    provider,
    host: url.hostname,
    kind,
    title: `${labels[provider]} · ${kindLabel[kind]}`,
    downloadReady: true,
    note: "سيتم التحقق من إمكانية الوصول عند بدء التنزيل. يجب أن يكون المحتوى عامًا ومسموحًا بتنزيله.",
  };
}

async function commandExists(command: string) {
  try {
    await execFileAsync("sh", ["-lc", `command -v ${command}`]);
    return true;
  } catch {
    return false;
  }
}

export async function downloaderStatus() {
  const [ytDlp, ffmpeg] = await Promise.all([commandExists("yt-dlp"), commandExists("ffmpeg")]);
  return { ytDlp, ffmpeg, ready: ytDlp && ffmpeg };
}

export type RepairResult = {
  source: "rules" | "ai";
  severity: "info" | "warning" | "error";
  title: string;
  summary: string;
  steps: string[];
  retryable: boolean;
  suggestedCommand: string | null;
};

function ruleBasedRepair(input: { url?: string; error?: string; format?: "video" | "audio" }): RepairResult {
  const error = (input.error ?? "").toLowerCase();
  const format = input.format ?? "video";
  if (error.includes("private") || error.includes("login") || error.includes("sign in")) {
    return {
      source: "rules",
      severity: "error",
      title: "المحتوى يحتاج صلاحية وصول",
      summary: "الرابط يبدو خاصًا أو يتطلب تسجيل دخول. التطبيق لا يتجاوز الحماية أو الحسابات الخاصة.",
      steps: ["تأكد أن المنشور عام.", "افتح الرابط في المنصة نفسها للتأكد من أنه متاح دون تسجيل دخول.", "انسخ رابطًا عامًا جديدًا ثم أعد المحاولة."],
      retryable: false,
      suggestedCommand: null,
    };
  }
  if (error.includes("rate") || error.includes("429") || error.includes("too many")) {
    return {
      source: "rules",
      severity: "warning",
      title: "المنصة طلبت الانتظار",
      summary: "تم الوصول إلى حد مؤقت من المنصة، وإعادة المحاولة المتكررة الآن قد تزيد مدة الحظر.",
      steps: ["انتظر دقيقة أو دقيقتين.", "لا تبدأ تنزيلات متوازية كثيرة.", "أعد المحاولة مرة واحدة فقط."],
      retryable: true,
      suggestedCommand: null,
    };
  }
  if (error.includes("yt-dlp") || error.includes("not found") || error.includes("ffmpeg")) {
    return {
      source: "rules",
      severity: "error",
      title: "أداة التنزيل غير جاهزة",
      summary: "يحتاج الخادم إلى yt-dlp وffmpeg حتى يحول الرابط إلى ملف قابل للحفظ.",
      steps: ["ثبّت yt-dlp.", "ثبّت ffmpeg.", "أعد تشغيل خادم MediaFix AI ثم جرّب الرابط نفسه."],
      retryable: true,
      suggestedCommand: "python3 -m pip install --user yt-dlp && sudo apt-get install ffmpeg",
    };
  }
  if (input.url) {
    try {
      detectProvider(input.url);
    } catch {
      return {
        source: "rules",
        severity: "error",
        title: "الرابط خارج نطاق المكتبة",
        summary: "هذه النسخة تدعم YouTube وInstagram وTikTok فقط.",
        steps: ["انسخ الرابط من أحد المصادر الثلاثة.", "تجنب روابط المشاركة التي لا تبدأ بـ https:// إذا كانت ناقصة.", "لا تستخدم رابطًا لملف محلي أو لموقع آخر."],
        retryable: false,
        suggestedCommand: null,
      };
    }
  }
  return {
    source: "rules",
    severity: "info",
    title: `خطة تنزيل ${format === "audio" ? "الصوت" : "الفيديو"} جاهزة`,
    summary: "الرابط سليم مبدئيًا. إذا فشلت المحاولة فسيظهر سبب الفشل هنا مع الإصلاح الأنسب.",
    steps: ["تأكد أن المحتوى عام.", "ابدأ التنزيل مرة واحدة.", "استخدم زر الإصلاح الذكي إذا ظهرت رسالة من المنصة."],
    retryable: true,
    suggestedCommand: null,
  };
}

async function askBuiltInAi(prompt: string) {
  const baseUrl = process.env.MANUS_API_URL;
  const apiKey = process.env.MANUS_API_KEY;
  if (!baseUrl || !apiKey) return null;
  try {
    const response = await fetch(`${baseUrl}/v1/chat/completions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        messages: [
          { role: "system", content: "أنت مساعد دعم تقني لتطبيق MediaFix AI. كن صريحًا، لا تقترح تجاوز DRM أو الحسابات الخاصة، وأعد JSON فقط." },
          { role: "user", content: prompt },
        ],
        response_format: { type: "json_object" },
      }),
    });
    if (!response.ok) return null;
    const body = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> };
    const content = body.choices?.[0]?.message?.content;
    if (!content) return null;
    const parsed = JSON.parse(content) as Partial<RepairResult>;
    if (!parsed.title || !parsed.summary || !Array.isArray(parsed.steps)) return null;
    return {
      source: "ai" as const,
      severity: parsed.severity === "error" || parsed.severity === "warning" ? parsed.severity : "info",
      title: parsed.title,
      summary: parsed.summary,
      steps: parsed.steps.slice(0, 4).map(String),
      retryable: parsed.retryable !== false,
      suggestedCommand: parsed.suggestedCommand ? String(parsed.suggestedCommand) : null,
    } satisfies RepairResult;
  } catch {
    return null;
  }
}

export async function buildRepair(input: { url?: string; error?: string; format?: "video" | "audio" }) {
  const fallback = ruleBasedRepair(input);
  const ai = await askBuiltInAi(
    JSON.stringify({
      task: "classify_media_download_error",
      allowedProviders: ["youtube", "instagram", "tiktok"],
      input: { url: input.url ?? "", error: input.error ?? "", format: input.format ?? "video" },
      expected: { title: "Arabic short title", summary: "Arabic explanation", steps: ["Arabic actionable steps"], retryable: true, suggestedCommand: null },
    }),
  );
  return ai ?? fallback;
}

export async function streamDownload(rawUrl: string, format: "video" | "audio", res: import("express").Response) {
  const { url } = detectProvider(rawUrl);
  const status = await downloaderStatus();
  if (!status.ytDlp || !status.ffmpeg) {
    res.status(501).json({
      error: "downloader_unavailable",
      message: "الخادم يحتاج إلى yt-dlp وffmpeg قبل تشغيل التنزيل.",
    });
    return;
  }

  const safeFormat = format === "audio" ? "bestaudio/best" : "bv*[ext=mp4]+ba[ext=m4a]/b[ext=mp4]/best";
  const extension = format === "audio" ? "m4a" : "mp4";
  const filename = `mediafix-${Date.now()}.${extension}`;
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  res.setHeader("Content-Type", format === "audio" ? "audio/mp4" : "video/mp4");

  const child = spawn("yt-dlp", ["--no-playlist", "--no-warnings", "--restrict-filenames", "-f", safeFormat, "-o", "-", url.toString()], {
    stdio: ["ignore", "pipe", "pipe"],
  });
  let errorOutput = "";
  child.stderr.on("data", (chunk) => {
    errorOutput += chunk.toString();
  });
  child.on("error", () => {
    if (!res.headersSent) res.status(500).json({ error: "download_failed", message: "تعذر تشغيل أداة التنزيل." });
    else res.end();
  });
  child.on("close", (code) => {
    if (code !== 0) console.warn(`[media] yt-dlp exited ${code}: ${errorOutput.slice(-500)}`);
  });
  res.on("close", () => child.kill("SIGTERM"));
  child.stdout.pipe(res);
}
