import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { useShareIntentContext } from "expo-share-intent";
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";

import { ScreenContainer } from "@/components/screen-container";
import { addMediaHistory } from "@/lib/media-history";
import { trpc } from "@/lib/trpc";
import { getApiBaseUrl } from "@/constants/oauth";
import { useColors } from "@/hooks/use-colors";
import { askByokRepair } from "@/lib/ai-byok";

type Format = "video" | "audio";
type DownloadTask = { id: string; url: string; format: Format; status: "pending" | "downloading" | "completed" | "failed"; progress: number; error?: string; filename?: string };
type RepairResult = {
  source: "rules" | "ai";
  severity: "info" | "warning" | "error";
  title: string;
  summary: string;
  steps: string[];
  retryable: boolean;
  suggestedCommand: string | null;
};

const platformMeta = {
  youtube: { label: "YouTube", icon: "logo-youtube" as const, color: "#FF5E57" },
  instagram: { label: "Instagram", icon: "logo-instagram" as const, color: "#D9468D" },
  tiktok: { label: "TikTok", icon: "musical-notes" as const, color: "#59E1D3" },
  facebook: { label: "Facebook", icon: "logo-facebook" as const, color: "#5B8DEF" },
  x: { label: "X", icon: "logo-twitter" as const, color: "#A8B0B8" },
  reddit: { label: "Reddit", icon: "logo-reddit" as const, color: "#FF7A45" },
  twitch: { label: "Twitch", icon: "logo-twitch" as const, color: "#9B7BFF" },
  soundcloud: { label: "SoundCloud", icon: "cloud-outline" as const, color: "#FF9D35" },
  pinterest: { label: "Pinterest", icon: "logo-pinterest" as const, color: "#E05262" },
  snapchat: { label: "Snapchat", icon: "logo-snapchat" as const, color: "#E6D85B" },
  vimeo: { label: "Vimeo", icon: "logo-vimeo" as const, color: "#5AB8F5" },
  dailymotion: { label: "Dailymotion", icon: "play-circle-outline" as const, color: "#72B6FF" },
  streamable: { label: "Streamable", icon: "film-outline" as const, color: "#64D4A3" },
  mixcloud: { label: "Mixcloud", icon: "radio-outline" as const, color: "#7BC8FF" },
};

function BrandMark() {
  return (
    <View style={styles.brandMark}>
      <Ionicons name="download" size={22} color="#B8F36B" />
    </View>
  );
}

export default function HomeScreen() {
  const colors = useColors();
  const { hasShareIntent, shareIntent, resetShareIntent } = useShareIntentContext();
  const [url, setUrl] = useState("");
  const [format, setFormat] = useState<Format>("video");
  const [feedback, setFeedback] = useState("");
  const [repair, setRepair] = useState<RepairResult | null>(null);
  const [tasks, setTasks] = useState<DownloadTask[]>([]);
  const inspect = trpc.media.inspect.useMutation();
  const repairMutation = trpc.media.repair.useMutation();

  const refreshTasks = async () => {
    try {
      const response = await fetch(`${getApiBaseUrl()}/api/media/tasks`);
      if (response.ok) setTasks(((await response.json()) as { tasks: DownloadTask[] }).tasks);
    } catch {
      // Best effort while the API is offline.
    }
  };

  useEffect(() => {
    const kickoff = setTimeout(() => void refreshTasks(), 0);
    const timer = setInterval(() => void refreshTasks(), 1500);
    return () => { clearTimeout(kickoff); clearInterval(timer); };
  }, []);

  useEffect(() => {
    if (!hasShareIntent) return;
    const incomingUrl = shareIntent.webUrl ?? shareIntent.text?.match(/https?:\/\/\S+/i)?.[0];
    if (!incomingUrl) return;
    // This effect synchronizes the native Android share intent into the input field.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUrl(incomingUrl.replace(/[),.;]+$/, ""));
    inspect.reset();
    setRepair(null);
    setFeedback("تم لصق الرابط من تطبيق المشاركة. افحصه الآن.");
    resetShareIntent();
  }, [hasShareIntent, inspect, resetShareIntent, shareIntent.text, shareIntent.webUrl]);

  const inspection = inspect.data;
  const provider = inspection?.provider ? platformMeta[inspection.provider] : null;

  const runInspect = async () => {
    setFeedback("");
    setRepair(null);
    if (!url.trim()) {
      setFeedback("ألصق رابطًا أولًا من إحدى المنصات المدعومة.");
      return;
    }
    try {
      await inspect.mutateAsync({ url: url.trim() });
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : "تعذر فحص الرابط.");
    }
  };

  const openDownload = async () => {
    if (!inspection) return;
    setFeedback("");
    try {
      await addMediaHistory({ url: inspection.url, provider: inspection.provider, format, status: "ready" });
      const response = await fetch(`${getApiBaseUrl()}/api/media/tasks`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url: inspection.url, format }) });
      if (!response.ok) throw new Error("تعذر إنشاء مهمة التنزيل.");
      await refreshTasks();
      setFeedback("أضيف التنزيل إلى الطابور. يمكنك متابعة تقدمه أدناه.");
    } catch {
      setFeedback("لم نستطع فتح مسار التنزيل على هذا الجهاز.");
    }
  };

  const openTaskFile = async (task: DownloadTask) => {
    await Linking.openURL(`${getApiBaseUrl()}/api/media/tasks/${task.id}/file`);
  };

  const runRepair = async () => {
    setFeedback("");
    try {
      try {
        const byokResult = await askByokRepair({ url: url.trim() || undefined, format });
        if (byokResult) {
          setRepair(byokResult);
          return;
        }
      } catch {
        // If BYOK is not configured or unavailable, use the server rules/provider fallback below.
      }
      const result = await repairMutation.mutateAsync({ url: url.trim() || undefined, format });
      setRepair(result);
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : "تعذر تشغيل الإصلاح الذكي.");
    }
  };

  return (
    <ScreenContainer edges={["top", "left", "right"]}>
      <ScrollView
        style={styles.screenScroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        nestedScrollEnabled
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        <View style={styles.headerRow}>
          <View style={styles.headerCopy}>
            <Text style={[styles.eyebrow, { color: colors.primary }]}>MEDIAFIX AI</Text>
            <Text style={[styles.title, { color: colors.foreground }]}>نزّلها. أصلحها.</Text>
            <Text style={[styles.subtitle, { color: colors.muted }]}>مساحتك الصغيرة للوسائط العامة، بدون تعقيد.</Text>
          </View>
          <BrandMark />
        </View>

        <View style={[styles.heroCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.cardHeadingRow}>
            <View style={[styles.liveDot, { backgroundColor: colors.primary }]} />
            <Text style={[styles.cardKicker, { color: colors.muted }]}>لوحة التنزيل</Text>
            <Text style={[styles.cardStatus, { color: colors.primary }]}>جاهز</Text>
          </View>
          <Text style={[styles.cardTitle, { color: colors.foreground }]}>ضع رابط المحتوى هنا</Text>
          <Text style={[styles.cardHint, { color: colors.muted }]}>يدعم منصات اجتماعية متعددة — شارك الرابط هنا مباشرة</Text>

          <View style={[styles.inputShell, { backgroundColor: colors.background, borderColor: colors.border }]}>
            <Ionicons name="link-outline" size={20} color={colors.muted} />
            <TextInput
              value={url}
              onChangeText={(value) => {
                setUrl(value);
                if (inspection) inspect.reset();
                setFeedback("");
              }}
              placeholder="https://..."
              placeholderTextColor={colors.muted}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              style={[styles.input, { color: colors.foreground }]}
              textAlign="left"
              returnKeyType="go"
              onSubmitEditing={runInspect}
            />
            {url.length > 0 ? (
              <Pressable onPress={() => setUrl("")} hitSlop={10}>
                <Ionicons name="close-circle" size={20} color={colors.muted} />
              </Pressable>
            ) : null}
          </View>

          <View style={styles.platformRow}>
            {(Object.keys(platformMeta) as (keyof typeof platformMeta)[]).map((key) => {
              const item = platformMeta[key];
              return (
                <View key={key} style={[styles.platformChip, { backgroundColor: `${item.color}18` }]}>
                  <Ionicons name={item.icon} size={14} color={item.color} />
                  <Text style={[styles.platformText, { color: colors.foreground }]}>{item.label}</Text>
                </View>
              );
            })}
          </View>

          <View style={[styles.formatRow, { backgroundColor: colors.background }]}>
            {(["video", "audio"] as Format[]).map((item) => {
              const active = format === item;
              return (
                <Pressable
                  key={item}
                  onPress={() => setFormat(item)}
                  style={[styles.formatButton, active && { backgroundColor: colors.primary }]}
                >
                  <Ionicons name={item === "video" ? "videocam-outline" : "musical-note-outline"} size={17} color={active ? "#101411" : colors.muted} />
                  <Text style={[styles.formatText, { color: active ? "#101411" : colors.muted }]}>{item === "video" ? "فيديو MP4" : "صوت فقط"}</Text>
                </Pressable>
              );
            })}
          </View>

          <Pressable onPress={runInspect} style={[styles.primaryButton, { backgroundColor: colors.primary }]} disabled={inspect.isPending}>
            {inspect.isPending ? <ActivityIndicator color="#101411" /> : <Ionicons name="scan-outline" size={19} color="#101411" />}
            <Text style={styles.primaryButtonText}>{inspect.isPending ? "نفحص الرابط..." : "فحص الرابط"}</Text>
          </Pressable>
        </View>

        {feedback ? (
          <View style={[styles.feedback, { backgroundColor: `${colors.warning}18`, borderColor: `${colors.warning}55` }]}>
            <Ionicons name="information-circle-outline" size={20} color={colors.warning} />
            <Text style={[styles.feedbackText, { color: colors.foreground }]}>{feedback}</Text>
          </View>
        ) : null}

        {inspection && provider ? (
          <View style={[styles.resultCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.resultTopRow}>
              <View style={[styles.providerIcon, { backgroundColor: `${provider.color}22` }]}>
                <Ionicons name={provider.icon} size={23} color={provider.color} />
              </View>
              <View style={styles.resultCopy}>
                <Text style={[styles.resultTitle, { color: colors.foreground }]}>{inspection.title}</Text>
                <Text style={[styles.resultUrl, { color: colors.muted }]} numberOfLines={1}>{inspection.host}</Text>
              </View>
              <View style={[styles.readyBadge, { backgroundColor: `${colors.primary}20` }]}>
                <Text style={[styles.readyBadgeText, { color: colors.primary }]}>مقبول</Text>
              </View>
            </View>
            <View style={[styles.noteBox, { borderColor: colors.border }]}>
              <Ionicons name="shield-checkmark-outline" size={17} color={colors.primary} />
              <Text style={[styles.noteText, { color: colors.muted }]}>{inspection.note}</Text>
            </View>
            <Pressable onPress={openDownload} style={[styles.downloadButton, { backgroundColor: colors.primary }]}>
              <Ionicons name="download-outline" size={19} color="#101411" />
              <Text style={styles.primaryButtonText}>تنزيل {format === "video" ? "الفيديو" : "الصوت"}</Text>
            </Pressable>
          </View>
        ) : null}

        <View style={styles.sectionHeader}>
          <View><Text style={[styles.sectionTitle, { color: colors.foreground }]}>طابور التنزيل</Text><Text style={[styles.sectionHint, { color: colors.muted }]}>يمكن تشغيل تنزيلين في الوقت نفسه، والباقي ينتظر دوره.</Text></View>
          <Ionicons name="list-outline" size={23} color={colors.primary} />
        </View>
        {tasks.length ? tasks.map((task) => (
          <Animated.View key={task.id} entering={FadeInDown.duration(320)} style={[styles.taskCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.taskTop}><Text style={[styles.taskStatus, { color: task.status === "failed" ? colors.warning : colors.primary }]}>{task.status === "pending" ? "في الانتظار" : task.status === "downloading" ? "جاري التنزيل" : task.status === "completed" ? "اكتمل" : "فشل"}</Text><Text style={[styles.taskUrl, { color: colors.foreground }]} numberOfLines={1}>{task.url}</Text></View>
            <View style={[styles.progressTrack, { backgroundColor: colors.border }]}><View style={[styles.progressFill, { width: `${task.progress}%`, backgroundColor: task.status === "failed" ? colors.warning : colors.primary }]} /></View>
            <View style={styles.taskBottom}><Text style={[styles.taskMeta, { color: colors.muted }]}>{task.progress}% · {task.format === "video" ? "فيديو" : "صوت"}</Text>{task.status === "completed" ? <Pressable onPress={() => void openTaskFile(task)}><Text style={[styles.openFile, { color: colors.primary }]}>فتح الملف</Text></Pressable> : null}</View>
          </Animated.View>
        )) : <Text style={[styles.emptyTasks, { color: colors.muted }]}>لا توجد تنزيلات في الطابور بعد.</Text>}

        <View style={styles.sectionHeader}>
          <View>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>مصلح ذكي</Text>
            <Text style={[styles.sectionHint, { color: colors.muted }]}>وجدت مشكلة؟ ابدأ من هنا.</Text>
          </View>
          <Ionicons name="sparkles-outline" size={23} color={colors.primary} />
        </View>
        <View style={[styles.repairCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={[styles.repairStripe, { backgroundColor: colors.primary }]} />
          <View style={styles.repairBody}>
            <Text style={[styles.repairTitle, { color: colors.foreground }]}>حلّل الرابط أو سبب الفشل</Text>
            <Text style={[styles.repairText, { color: colors.muted }]}>يصنف المشكلة ويقترح أقصر حل، من دون تجاوز خصوصية المنصة أو حمايتها.</Text>
            <Pressable onPress={runRepair} style={[styles.secondaryButton, { borderColor: colors.border }]} disabled={repairMutation.isPending}>
              {repairMutation.isPending ? <ActivityIndicator color={colors.primary} /> : <Ionicons name="sparkles" size={17} color={colors.primary} />}
              <Text style={[styles.secondaryButtonText, { color: colors.foreground }]}>{repairMutation.isPending ? "يحلل..." : "تشغيل الإصلاح الذكي"}</Text>
            </Pressable>
          </View>
        </View>

        {repair ? (
          <View style={[styles.repairResult, { backgroundColor: colors.surface, borderColor: colors.primary }]}>
            <View style={styles.resultTopRow}>
              <View style={[styles.repairResultIcon, { backgroundColor: `${colors.primary}20` }]}>
                <Ionicons name="construct-outline" size={20} color={colors.primary} />
              </View>
              <View style={styles.resultCopy}>
                <Text style={[styles.resultTitle, { color: colors.foreground }]}>{repair.title}</Text>
                <Text style={[styles.resultUrl, { color: colors.muted }]}>{repair.source === "ai" ? "تحليل AI" : "تحليل قواعد"}</Text>
              </View>
            </View>
            <Text style={[styles.repairSummary, { color: colors.foreground }]}>{repair.summary}</Text>
            {repair.steps.map((step: string, index: number) => (
              <View key={`${step}-${index}`} style={styles.stepRow}>
                <Text style={[styles.stepNumber, { color: colors.primary }]}>{index + 1}</Text>
                <Text style={[styles.stepText, { color: colors.muted }]}>{step}</Text>
              </View>
            ))}
          </View>
        ) : null}

        <View style={[styles.disclaimer, { borderColor: colors.border }]}>
          <Ionicons name="lock-closed-outline" size={15} color={colors.muted} />
          <Text style={[styles.disclaimerText, { color: colors.muted }]}>استخدم التطبيق مع المحتوى العام الذي تملك حق تنزيله.</Text>
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  screenScroll: { flex: 1 },
  scrollContent: { flexGrow: 1, padding: 20, paddingBottom: 54, gap: 16 },
  headerRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 4 },
  headerCopy: { gap: 4, flex: 1 },
  brandMark: { width: 48, height: 48, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: "#182019", borderWidth: 1, borderColor: "#334A34" },
  eyebrow: { fontSize: 12, fontWeight: "800", letterSpacing: 1.5 },
  title: { fontSize: 31, fontWeight: "900", letterSpacing: -0.8 },
  subtitle: { fontSize: 14, lineHeight: 21 },
  heroCard: { borderWidth: 1, borderRadius: 24, padding: 18, gap: 12, shadowColor: "#000", shadowOpacity: 0.08, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 2 },
  cardHeadingRow: { flexDirection: "row", alignItems: "center", gap: 7 },
  liveDot: { width: 7, height: 7, borderRadius: 4 },
  cardKicker: { fontSize: 12, fontWeight: "700", flex: 1 },
  cardStatus: { fontSize: 12, fontWeight: "800" },
  cardTitle: { fontSize: 20, fontWeight: "800", textAlign: "right" },
  cardHint: { fontSize: 13, textAlign: "right", marginTop: -5 },
  inputShell: { minHeight: 56, borderWidth: 1, borderRadius: 15, flexDirection: "row", alignItems: "center", paddingHorizontal: 14, gap: 10 },
  input: { flex: 1, minHeight: 54, fontSize: 15 },
  platformRow: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
  platformChip: { flexDirection: "row", alignItems: "center", gap: 5, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 6 },
  platformText: { fontSize: 11, fontWeight: "700" },
  formatRow: { flexDirection: "row", borderRadius: 14, padding: 4, gap: 4 },
  formatButton: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7, borderRadius: 11, paddingVertical: 11 },
  formatText: { fontSize: 13, fontWeight: "800" },
  primaryButton: { minHeight: 52, borderRadius: 15, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  primaryButtonText: { color: "#101411", fontSize: 15, fontWeight: "900" },
  feedback: { borderWidth: 1, borderRadius: 15, padding: 13, flexDirection: "row", alignItems: "flex-start", gap: 9 },
  feedbackText: { flex: 1, fontSize: 13, lineHeight: 20, textAlign: "right" },
  resultCard: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 14 },
  resultTopRow: { flexDirection: "row", alignItems: "center", gap: 11 },
  providerIcon: { width: 48, height: 48, borderRadius: 15, justifyContent: "center", alignItems: "center" },
  resultCopy: { flex: 1, gap: 4 },
  resultTitle: { fontSize: 15, fontWeight: "800", textAlign: "right" },
  resultUrl: { fontSize: 12, textAlign: "right" },
  readyBadge: { borderRadius: 999, paddingHorizontal: 9, paddingVertical: 6 },
  readyBadgeText: { fontSize: 11, fontWeight: "900" },
  noteBox: { borderTopWidth: 1, paddingTop: 11, flexDirection: "row", alignItems: "flex-start", gap: 8 },
  noteText: { flex: 1, fontSize: 12, lineHeight: 18, textAlign: "right" },
  downloadButton: { minHeight: 48, borderRadius: 14, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 8 },
  sectionHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 6 },
  sectionTitle: { fontSize: 20, fontWeight: "900", textAlign: "right" },
  sectionHint: { fontSize: 12, marginTop: 2, textAlign: "right" },
  repairCard: { borderWidth: 1, borderRadius: 20, flexDirection: "row", overflow: "hidden" },
  repairStripe: { width: 5 },
  repairBody: { padding: 16, gap: 9, flex: 1 },
  repairTitle: { fontSize: 16, fontWeight: "800", textAlign: "right" },
  repairText: { fontSize: 13, lineHeight: 20, textAlign: "right" },
  secondaryButton: { borderWidth: 1, borderRadius: 13, minHeight: 44, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 7, marginTop: 3 },
  secondaryButtonText: { fontSize: 13, fontWeight: "800" },
  repairResult: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 12 },
  repairResultIcon: { width: 40, height: 40, borderRadius: 13, alignItems: "center", justifyContent: "center" },
  repairSummary: { fontSize: 13, lineHeight: 21, textAlign: "right" },
  stepRow: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  stepNumber: { fontSize: 13, fontWeight: "900", width: 18, textAlign: "center" },
  stepText: { flex: 1, fontSize: 13, lineHeight: 20, textAlign: "right" },
  disclaimer: { borderTopWidth: 1, paddingTop: 13, flexDirection: "row", alignItems: "center", gap: 7 },
  disclaimerText: { flex: 1, fontSize: 11, textAlign: "right" },
  taskCard: { borderWidth: 1, borderRadius: 16, padding: 13, gap: 10 },
  taskTop: { flexDirection: "row", alignItems: "center", gap: 8 },
  taskStatus: { fontSize: 12, fontWeight: "900" },
  taskUrl: { flex: 1, fontSize: 12, textAlign: "right" },
  progressTrack: { height: 7, borderRadius: 7, overflow: "hidden" },
  progressFill: { height: "100%", borderRadius: 7 },
  taskBottom: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  taskMeta: { fontSize: 11 },
  openFile: { fontSize: 12, fontWeight: "900" },
  emptyTasks: { fontSize: 12, textAlign: "right" },
});
