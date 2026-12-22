import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ArrowLeft, BookOpen, BookText } from "lucide-react-native";
import * as Haptics from "expo-haptics";
import { useSuryoyeTheme } from "../../theme/colors";
import { centeredContentStyle } from "../../theme/layout";
import { padSertoText, SURAYT_FONTS } from "../../theme/typography";
import { ReferenceLibraryPane, type ReferencePaneMode } from "./components/ReferenceLibraryPane";

/**
 * Standalone fallback route (/reading) wrapping ReferenceLibraryPane for deep links
 * and direct navigation from the Learning Path milestones.
 */
export default function ReadingLibraryScreen() {
  const theme = useSuryoyeTheme();
  const router = useRouter();
  const { tab } = useLocalSearchParams<{ tab?: string }>();

  const [activeTab, setActiveTab] = useState<ReferencePaneMode>(() =>
    tab === "surcofo" ? "surcofo" : "readings"
  );

  const headerSerto = activeTab === "readings" ? "ܩܷܪܝܳܢܐ" : "ܣܘܪܥܳܦܐ";

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]} edges={["top"]}>
      <View style={[styles.topBar, { borderBottomColor: theme.border }]}>
        <Pressable onPress={() => router.back()} hitSlop={10} accessibilityLabel="Terug">
          <ArrowLeft size={22} color={theme.textPrimary} />
        </Pressable>
        <View style={styles.titleWrap}>
          <Text style={[styles.title, { color: theme.textPrimary }]}>Naslag</Text>
          <Text style={[styles.titleSerto, { color: theme.primaryText }]}>
            {padSertoText(headerSerto)}
          </Text>
        </View>
      </View>

      <View style={styles.tabRow}>
        <Pressable
          onPress={() => {
            Haptics.selectionAsync();
            setActiveTab("readings");
          }}
          style={[
            styles.tabBtn,
            {
              backgroundColor: activeTab === "readings" ? theme.primary : theme.surfaceElevated,
              borderColor: activeTab === "readings" ? theme.primary : theme.border,
            },
          ]}
        >
          <BookOpen
            size={14}
            color={activeTab === "readings" ? theme.onPrimary : theme.textSecondary}
          />
          <Text
            style={[
              styles.tabLabel,
              { color: activeTab === "readings" ? theme.onPrimary : theme.textSecondary },
            ]}
          >
            Verhalen
          </Text>
        </Pressable>
        <Pressable
          onPress={() => {
            Haptics.selectionAsync();
            setActiveTab("surcofo");
          }}
          style={[
            styles.tabBtn,
            {
              backgroundColor: activeTab === "surcofo" ? theme.primary : theme.surfaceElevated,
              borderColor: activeTab === "surcofo" ? theme.primary : theme.border,
            },
          ]}
        >
          <BookText
            size={14}
            color={activeTab === "surcofo" ? theme.onPrimary : theme.textSecondary}
          />
          <Text
            style={[
              styles.tabLabel,
              { color: activeTab === "surcofo" ? theme.onPrimary : theme.textSecondary },
            ]}
          >
            Grammatica
          </Text>
        </Pressable>
      </View>

      <ReferenceLibraryPane mode={activeTab} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    gap: 10,
  },
  titleWrap: { flex: 1, flexDirection: "row", alignItems: "center", gap: 8 },
  title: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 18 },
  titleSerto: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 22,
    lineHeight: 34,
    paddingHorizontal: 6,
    includeFontPadding: true,
    writingDirection: "rtl",
  },
  tabRow: {
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 6,
    ...centeredContentStyle,
  },
  tabBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 9,
  },
  tabLabel: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 13 },
});
