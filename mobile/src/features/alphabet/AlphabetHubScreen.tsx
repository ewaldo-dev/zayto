import { StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Play } from "lucide-react-native";
import { Pill, PILL_ROW_HIT_SLOP, ScreenTopBar } from "@suryoye-ui";
import { useSuryoyeTheme } from "../../theme/colors";
import { AlphabetReferencePane } from "./components/AlphabetReferencePane";
import { useAlphabetHubController } from "./hooks/useAlphabetHubController";

/**
 * Standalone Surayt Alphabet & Vowels stack screen (`/alphabet`), reusing
 * AlphabetReferencePane beneath ScreenTopBar with a back button and practice CTA.
 */
export default function AlphabetHubScreen() {
  const theme = useSuryoyeTheme();
  const ctrl = useAlphabetHubController();

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: theme.background }]}
      edges={["top", "bottom"]}
    >
      <ScreenTopBar
        centered
        title="Alfabet"
        subtitle="Serto en klinkers"
        onBack={ctrl.goBack}
        right={
          <Pill
            label={ctrl.activeTab === "vowels" ? "Oefen klinkers" : "Oefen letters"}
            size="md"
            tone="solidPrimary"
            hitSlop={PILL_ROW_HIT_SLOP}
            leadingIcon={<Play size={12} color={theme.onPrimary} fill={theme.onPrimary} />}
            onPress={ctrl.openPractice}
          />
        }
      />

      <AlphabetReferencePane ctrl={ctrl} showPracticeAction={false} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
});
