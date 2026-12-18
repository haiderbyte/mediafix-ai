import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { ScreenContainer } from "@/components/screen-container";
import { clearMediaHistory, MediaHistoryItem, readMediaHistory } from "@/lib/media-history";
import { useColors } from "@/hooks/use-colors";

const providerLabels = {
  youtube: "YouTube",
  instagram: "Instagram",
  tiktok: "TikTok",
  facebook: "Facebook",
  x: "X / Twitter",
  reddit: "Reddit",
  twitch: "Twitch",
  soundcloud: "SoundCloud",
  pinterest: "Pinterest",
  snapchat: "Snapchat",
  vimeo: "Vimeo",
  dailymotion: "Dailymotion",
  streamable: "Streamable",
  mixcloud: "Mixcloud",
} satisfies Record<MediaHistoryItem["provider"], string>;

export default function ActivityScreen() {
  const colors = useColors();
  const [items, setItems] = useState<MediaHistoryItem[]>([]);

  useEffect(() => {
    readMediaHistory().then(setItems);
  }, []);

  const clear = async () => {
    await clearMediaHistory();
    setItems([]);
  };

  return (
    <ScreenContainer>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <View>
            <Text style={[styles.eyebrow, { color: colors.primary }]}>YOUR LIBRARY</Text>
            <Text style={[styles.title, { color: colors.foreground }]}>النشاط</Text>
            <Text style={[styles.subtitle, { color: colors.muted }]}>آخر الروابط التي فحصتها أو جهزتها للتنزيل.</Text>
          </View>
          <View style={[styles.headerIcon, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Ionicons name="time-outline" size={24} color={colors.primary} />
          </View>
        </View>

        {items.length > 0 ? (
          <Pressable onPress={clear} style={styles.clearButton}>
            <Ionicons name="trash-outline" size={16} color={colors.error} />
            <Text style={[styles.clearText, { color: colors.error }]}>مسح السجل المحلي</Text>
          </Pressable>
        ) : null}

        {items.length === 0 ? (
          <View style={[styles.emptyCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={[styles.emptyIcon, { backgroundColor: `${colors.primary}18` }]}>
              <Ionicons name="file-tray-outline" size={29} color={colors.primary} />
            </View>
            <Text style={[styles.emptyTitle, { color: colors.foreground }]}>المكتبة فارغة الآن</Text>
            <Text style={[styles.emptyText, { color: colors.muted }]}>ابدأ بفحص رابط من الشاشة الرئيسية، وسيظهر هنا على جهازك فقط.</Text>
          </View>
        ) : (
          <View style={styles.list}>
            {items.map((item) => (
              <View key={item.id} style={[styles.itemCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <View style={[styles.itemIcon, { backgroundColor: `${colors.primary}18` }]}>
                  <Ionicons name={item.format === "audio" ? "musical-note-outline" : "videocam-outline"} size={20} color={colors.primary} />
                </View>
                <View style={styles.itemCopy}>
                  <Text style={[styles.itemProvider, { color: colors.foreground }]}>{providerLabels[item.provider]} · {item.format === "audio" ? "صوت" : "فيديو"}</Text>
                  <Text style={[styles.itemUrl, { color: colors.muted }]} numberOfLines={1}>{item.url}</Text>
                  <Text style={[styles.itemDate, { color: colors.muted }]}>{new Date(item.createdAt).toLocaleString("ar-SA")}</Text>
                </View>
                <View style={[styles.status, { backgroundColor: `${colors.primary}18` }]}>
                  <Text style={[styles.statusText, { color: colors.primary }]}>جاهز</Text>
                </View>
              </View>
            ))}
          </View>
        )}

        <View style={[styles.infoCard, { borderColor: colors.border }]}>
          <Ionicons name="phone-portrait-outline" size={18} color={colors.primary} />
          <Text style={[styles.infoText, { color: colors.muted }]}>السجل محلي داخل جهازك في هذا الإصدار، ولا يتم رفع الروابط إلى خادم دائم.</Text>
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, paddingBottom: 36, gap: 18 },
  header: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between" },
  eyebrow: { fontSize: 12, fontWeight: "800", letterSpacing: 1.3 },
  title: { fontSize: 31, fontWeight: "900", marginTop: 4 },
  subtitle: { fontSize: 14, lineHeight: 21, marginTop: 4, maxWidth: 280 },
  headerIcon: { width: 48, height: 48, borderRadius: 16, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  clearButton: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start" },
  clearText: { fontSize: 12, fontWeight: "800" },
  emptyCard: { borderWidth: 1, borderRadius: 22, padding: 24, alignItems: "center", gap: 10, marginTop: 8 },
  emptyIcon: { width: 62, height: 62, borderRadius: 22, alignItems: "center", justifyContent: "center", marginBottom: 4 },
  emptyTitle: { fontSize: 18, fontWeight: "900" },
  emptyText: { fontSize: 13, lineHeight: 21, textAlign: "center" },
  list: { gap: 10 },
  itemCard: { borderWidth: 1, borderRadius: 18, padding: 13, flexDirection: "row", alignItems: "center", gap: 10 },
  itemIcon: { width: 43, height: 43, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  itemCopy: { flex: 1, gap: 3 },
  itemProvider: { fontSize: 14, fontWeight: "800", textAlign: "right" },
  itemUrl: { fontSize: 11, textAlign: "right" },
  itemDate: { fontSize: 10, textAlign: "right" },
  status: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 5 },
  statusText: { fontSize: 10, fontWeight: "900" },
  infoCard: { borderTopWidth: 1, paddingTop: 14, flexDirection: "row", alignItems: "flex-start", gap: 8 },
  infoText: { flex: 1, fontSize: 12, lineHeight: 18, textAlign: "right" },
});
