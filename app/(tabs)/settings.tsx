import { Ionicons } from "@expo/vector-icons";
import { StyleSheet, Text, View } from "react-native";

import { ScreenContainer } from "@/components/screen-container";
import { trpc } from "@/lib/trpc";
import { useColors } from "@/hooks/use-colors";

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
  repoRow: { borderTopWidth: 1, paddingTop: 13, flexDirection: "row", alignItems: "center", gap: 8 },
  repoText: { fontSize: 13, fontWeight: "700" },
  notice: { borderTopWidth: 1, paddingTop: 14, flexDirection: "row", alignItems: "flex-start", gap: 8 },
  noticeText: { flex: 1, fontSize: 12, lineHeight: 19, textAlign: "right" },
});
