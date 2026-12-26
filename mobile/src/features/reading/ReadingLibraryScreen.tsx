import { useState } from "react";
import { StyleSheet, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { BookOpen, BookText } from "lucide-react-native";
import { ScreenTopBar } from "../../components/suryoye-ui/ScreenTopBar";
import {
  SegmentedControl,
  type SegmentedControlOption,
} from "../../components/suryoye-ui/SegmentedControl";
import { useSuryoyeTheme } from "../../theme/colors";
import { centeredContentStyle } from "../../theme/layout";
import { padSertoText, SURAYT_FONTS } from "../../theme/typography";
import { ReferenceLibraryPane, type ReferencePaneMode } from "./components/ReferenceLibraryPane";

const REFERENCE_TAB_OPTIONS: readonly SegmentedControlOption<ReferencePaneMode>[] = [
  {
    value: "readings",
    label: "Verhalen",
    renderIcon: (color) => <BookOpen size={14} color={color} />,
  },
  {
    value: "surcofo",
    label: "Grammatica",
    renderIcon: (color) => <BookText size={14} color={color} />,
  },
];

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
      <ScreenTopBar
        centered
        title="Naslag"
        titleAccessory={
          <Text style={[styles.titleSerto, { color: theme.primaryText }]}>
            {padSertoText(headerSerto)}
          </Text>
        }
        onBack={() => router.back()}
      />

      <SegmentedControl
        variant="cards"
        size="md"
        haptic="selection"
        options={REFERENCE_TAB_OPTIONS}
        value={activeTab}
        onChange={setActiveTab}
        style={styles.tabRow}
      />

      <ReferenceLibraryPane mode={activeTab} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  titleSerto: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 22,
    lineHeight: 36,
    paddingHorizontal: 6,
    includeFontPadding: true,
    writingDirection: "rtl",
  },
  tabRow: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 6,
    ...centeredContentStyle,
  },
});
