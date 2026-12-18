import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { ScreenContainer } from "@/components/screen-container";
import { trpc } from "@/lib/trpc";
import { useColors } from "@/hooks/use-colors";
import {
  defaultsForProvider,
  loadByokSettings,
  maskApiKey,
  saveByokSettings,
  type ByokProvider,
  type ByokSettings,
} from "@/lib/ai-byok";

function StatusLine({ label, ready, colors }: { label: string; ready: boolean; colors: ReturnType<typeof useColors> }) {
  return (
    <View style={styles.statusLine}>
      <View style={[styles.statusIcon, { backgroundColor: ready ? `${colors.primary}20` : `${colors.warning}20` }]}>
        <Ionicons name={ready ? "checkmark" : "alert-outline"} size={16} color={ready ? colors.primary : colors.warning} />
      </View>
      <Text style={[styles.statusLabel, { color: colors.foreground }]}>{label}</Text>
      <Text style={[styles.statusValue, { color: ready ? colors.primary : colors.warning }]}>{ready ? "جاهز" : "يحتاج إعداد"}</Text>
    </View>
  );
}

export default function SettingsScreen() {
  const colors = useColors();
  const status = trpc.media.downloaderStatus.useQuery(undefined, { retry: false });
  const [byok, setByok] = useState<ByokSettings>(defaultsForProvider("groq"));
  const [showKey, setShowKey] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    loadByokSettings().then(setByok);
  }, []);

  const chooseProvider = (provider: ByokProvider) => {
    setByok((current) => ({ ...defaultsForProvider(provider), apiKey: current.apiKey }));
    setSaved(false);
  };

  const persistByok = async () => {
    await saveByokSettings(byok);
    setSaved(true);
  };

  return (
    <ScreenContainer>
      <View style={styles.content}>
        <View style={styles.header}>
          <View>
            <Text style={[styles.eyebrow, { color: colors.primary }]}>YOUR WORKSHOP</Text>
            <Text style={[styles.title, { color: colors.foreground }]}>الإعدادات</Text>
            <Text style={[styles.subtitle, { color: colors.muted }]}>هذه مكتبتك أنت — عدّلها ووسّعها كما تريد.</Text>
          </View>
          <View style={[styles.headerIcon, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Ionicons name="options-outline" size={24} color={colors.primary} />
          </View>
        </View>

        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.cardHeader}>
            <View style={[styles.cardIcon, { backgroundColor: `${colors.primary}18` }]}>
              <Ionicons name="hardware-chip-outline" size={20} color={colors.primary} />
            </View>
            <View style={styles.cardCopy}>
              <Text style={[styles.cardTitle, { color: colors.foreground }]}>جاهزية محرك الوسائط</Text>
              <Text style={[styles.cardHint, { color: colors.muted }]}>يتحقق التطبيق من الخادم المتصل به.</Text>
            </View>
          </View>
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          {status.isLoading ? (
            <Text style={[styles.loading, { color: colors.muted }]}>نقرأ حالة الأدوات...</Text>
          ) : (
            <>
              <StatusLine label="yt-dlp" ready={Boolean(status.data?.ytDlp)} colors={colors} />
              <StatusLine label="ffmpeg" ready={Boolean(status.data?.ffmpeg)} colors={colors} />
              <StatusLine label="Node / Deno لـ YouTube" ready={Boolean(status.data?.jsRuntime)} colors={colors} />
            </>
          )}
          {!status.data?.ready && !status.isLoading ? (
            <Text style={[styles.installNote, { color: colors.muted }]}>ثبّت الأداتين على الخادم حسب تعليمات README حتى يعمل التنزيل الكامل.</Text>
          ) : null}
        </View>

        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.cardHeader}>
            <View style={[styles.cardIcon, { backgroundColor: `${colors.primary}18` }]}>
              <Ionicons name="sparkles-outline" size={20} color={colors.primary} />
            </View>
            <View style={styles.cardCopy}>
              <Text style={[styles.cardTitle, { color: colors.foreground }]}>مزوّد الإصلاح الذكي</Text>
              <Text style={[styles.cardHint, { color: colors.muted }]}>السحابي والمحلي يعملان من الخادم، لا من داخل APK.</Text>
            </View>
          </View>
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          <StatusLine label={status.data?.ai?.provider ?? "غير مضبوط"} ready={Boolean(status.data?.ai?.configured)} colors={colors} />
          <Text style={[styles.installNote, { color: colors.muted }]}>{status.data?.ai?.note ?? "ستظهر حالة المزود بعد الاتصال بالخادم."}</Text>
        </View>

        <View style={[styles.byokCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.cardHeader}>
            <View style={[styles.cardIcon, { backgroundColor: `${colors.primary}18` }]}>
              <Ionicons name="key-outline" size={20} color={colors.primary} />
            </View>
            <View style={styles.cardCopy}>
              <Text style={[styles.cardTitle, { color: colors.foreground }]}>مزوّد الذكاء الاصطناعي</Text>
              <Text style={[styles.cardHint, { color: colors.muted }]}>BYOK — يخرج الطلب مباشرة من جهازك إلى المزود، والمفتاح محفوظ محليًا فقط.</Text>
            </View>
          </View>
          <View style={[styles.localBadge, { backgroundColor: `${colors.primary}18` }]}>
            <Ionicons name="shield-checkmark-outline" size={16} color={colors.primary} />
            <Text style={[styles.localBadgeText, { color: colors.primary }]}>اتصال مباشر · BYOK</Text>
          </View>
          <Text style={[styles.fieldLabel, { color: colors.foreground }]}>المزود</Text>
          <View style={styles.providerChoices}>
            {([["groq", "Groq Cloud"], ["openai-compatible", "OpenAI-compatible"], ["ollama", "Ollama محلي"]] as [ByokProvider, string][]).map(([provider, label]) => (
              <Pressable key={provider} onPress={() => chooseProvider(provider)} style={[styles.providerChoice, { borderColor: byok.provider === provider ? colors.primary : colors.border, backgroundColor: byok.provider === provider ? `${colors.primary}14` : colors.background }]}>
                <Text style={[styles.providerChoiceText, { color: colors.foreground }]}>{label}</Text>
                {byok.provider === provider ? <Ionicons name="checkmark-circle" size={18} color={colors.primary} /> : null}
              </Pressable>
            ))}
          </View>
          <Text style={[styles.helperText, { color: colors.muted }]}>{byok.provider === "groq" ? "نماذج سريعة عبر Groq Cloud؛ يتصل التطبيق بمفتاحك مباشرة." : byok.provider === "ollama" ? "يتصل بجهاز Ollama المحلي. لا تستخدم 127.0.0.1 إذا كان الخادم على جهاز آخر." : "أدخل عنوان أي API متوافق مع صيغة OpenAI Chat Completions."}</Text>
          {byok.provider !== "groq" ? (
            <TextInput value={byok.baseUrl} onChangeText={(baseUrl) => { setByok((current) => ({ ...current, baseUrl })); setSaved(false); }} placeholder="https://provider.example/v1" placeholderTextColor={colors.muted} autoCapitalize="none" autoCorrect={false} style={[styles.byokInput, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.background }]} />
          ) : null}
          <TextInput value={byok.model} onChangeText={(model) => { setByok((current) => ({ ...current, model })); setSaved(false); }} placeholder="اسم النموذج" placeholderTextColor={colors.muted} autoCapitalize="none" autoCorrect={false} style={[styles.byokInput, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.background }]} />
          <Text style={[styles.fieldLabel, { color: colors.foreground }]}>مفتاح API</Text>
          <View style={[styles.keyInputShell, { borderColor: colors.border, backgroundColor: colors.background }]}>
            <Ionicons name="lock-closed" size={18} color={colors.primary} />
            <TextInput value={showKey ? byok.apiKey : maskApiKey(byok.apiKey)} onChangeText={(apiKey) => { setByok((current) => ({ ...current, apiKey })); setSaved(false); }} placeholder={byok.provider === "ollama" ? "اختياري" : "ألصق مفتاحك هنا"} placeholderTextColor={colors.muted} secureTextEntry={!showKey} autoCapitalize="none" autoCorrect={false} style={[styles.keyInput, { color: colors.foreground }]} />
            <Pressable onPress={() => setShowKey((value) => !value)} hitSlop={8}><Text style={[styles.showKey, { color: colors.primary }]}>{showKey ? "إخفاء" : "إظهار"}</Text></Pressable>
          </View>
          <Text style={[styles.installNote, { color: colors.muted }]}>يُحفظ المفتاح في التخزين الآمن على الجهاز ولا يظهر بعد الحفظ ولا يمر عبر خادم MediaFix.</Text>
          <Pressable onPress={persistByok} style={[styles.saveButton, { backgroundColor: colors.primary }]}>
            <Ionicons name={saved ? "checkmark" : "save-outline"} size={18} color="#101411" />
            <Text style={styles.saveButtonText}>{saved ? "تم الحفظ محليًا" : "حفظ إعدادات المزود"}</Text>
          </Pressable>
        </View>

        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.cardHeader}>
            <View style={[styles.cardIcon, { backgroundColor: `${colors.primary}18` }]}>
              <Ionicons name="code-slash-outline" size={20} color={colors.primary} />
            </View>
            <View style={styles.cardCopy}>
              <Text style={[styles.cardTitle, { color: colors.foreground }]}>مفتوح المصدر من البداية</Text>
              <Text style={[styles.cardHint, { color: colors.muted }]}>الكود والهوية والموصلات قابلة للتعديل منك.</Text>
            </View>
          </View>
          <View style={[styles.repoRow, { borderTopColor: colors.border }]}>
            <Ionicons name="git-branch-outline" size={18} color={colors.primary} />
            <Text style={[styles.repoText, { color: colors.foreground }]}>MediaFix AI · v1.0</Text>
          </View>
        </View>

        <View style={[styles.notice, { borderColor: colors.border }]}>
          <Ionicons name="shield-checkmark-outline" size={18} color={colors.primary} />
          <Text style={[styles.noticeText, { color: colors.muted }]}>لا يتجاوز التطبيق DRM أو تسجيل الدخول أو الحسابات الخاصة. استخدمه للمحتوى العام المسموح لك بتنزيله.</Text>
        </View>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, gap: 16 },
  header: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 4 },
  eyebrow: { fontSize: 12, fontWeight: "800", letterSpacing: 1.3 },
  title: { fontSize: 31, fontWeight: "900", marginTop: 4 },
  subtitle: { fontSize: 14, lineHeight: 21, marginTop: 4, maxWidth: 290 },
  headerIcon: { width: 48, height: 48, borderRadius: 16, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  card: { borderWidth: 1, borderRadius: 21, padding: 16, gap: 13 },
  byokCard: { borderWidth: 1, borderRadius: 21, padding: 16, gap: 13 },
  cardHeader: { flexDirection: "row", alignItems: "center", gap: 11 },
  cardIcon: { width: 43, height: 43, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  cardCopy: { flex: 1, gap: 3 },
  cardTitle: { fontSize: 15, fontWeight: "800", textAlign: "right" },
  cardHint: { fontSize: 12, textAlign: "right", lineHeight: 18 },
  divider: { height: 1 },
  statusLine: { flexDirection: "row", alignItems: "center", gap: 9 },
  statusIcon: { width: 30, height: 30, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  statusLabel: { fontSize: 13, fontWeight: "700", flex: 1 },
  statusValue: { fontSize: 12, fontWeight: "900" },
  loading: { fontSize: 13, textAlign: "right" },
  installNote: { fontSize: 12, lineHeight: 19, textAlign: "right" },
  localBadge: { borderRadius: 999, paddingHorizontal: 11, paddingVertical: 8, alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 6 },
  localBadgeText: { fontSize: 12, fontWeight: "800" },
  fieldLabel: { fontSize: 13, fontWeight: "800", textAlign: "right" },
  providerChoices: { gap: 8 },
  providerChoice: { minHeight: 48, borderWidth: 1, borderRadius: 14, paddingHorizontal: 13, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  providerChoiceText: { fontSize: 13, fontWeight: "700" },
  helperText: { fontSize: 12, lineHeight: 19, textAlign: "right" },
  byokInput: { minHeight: 48, borderWidth: 1, borderRadius: 14, paddingHorizontal: 13, fontSize: 13, textAlign: "left" },
  keyInputShell: { minHeight: 52, borderWidth: 1, borderRadius: 14, paddingHorizontal: 13, flexDirection: "row", alignItems: "center", gap: 9 },
  keyInput: { flex: 1, minHeight: 48, fontSize: 13, textAlign: "left" },
  showKey: { fontSize: 12, fontWeight: "800" },
  saveButton: { minHeight: 48, borderRadius: 14, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  saveButtonText: { color: "#101411", fontSize: 14, fontWeight: "900" },
  repoRow: { borderTopWidth: 1, paddingTop: 13, flexDirection: "row", alignItems: "center", gap: 8 },
  repoText: { fontSize: 13, fontWeight: "700" },
  notice: { borderTopWidth: 1, paddingTop: 14, flexDirection: "row", alignItems: "flex-start", gap: 8 },
  noticeText: { flex: 1, fontSize: 12, lineHeight: 19, textAlign: "right" },
});
