import { StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { Layers, RotateCcw } from "lucide-react-native";
import { NavRowCard } from "@suryoye-ui";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";
import { describePracticeSuggestion, PracticeSuggestion } from "../model/practiceSuggestionModel";

/** From this text size the icon gives its width to the text, so it fits on a 320dp screen. */
const LARGE_TEXT_SCALE = 1.3;

interface PracticeSuggestionRowProps {
  suggestion: PracticeSuggestion;
  onPress: () => void;
}

/** One calm row that starts the suggested practice round directly. */
export function PracticeSuggestionRow({ suggestion, onPress }: PracticeSuggestionRowProps) {
  const theme = useSuryoyeTheme();
  const { fontScale } = useWindowDimensions();
  const { titleNl, detailNl, accessibilityLabelNl } = describePracticeSuggestion(suggestion);
  const Icon = suggestion.kind === "missed" ? RotateCcw : Layers;

  return (
    <View style={styles.wrap}>
      <NavRowCard
        onPress={onPress}
        accessibilityLabel={accessibilityLabelNl}
        leading={
          fontScale < LARGE_TEXT_SCALE ? (
            <View
              testID="practice-suggestion-icon"
              style={[styles.icon, { backgroundColor: theme.oliveSoft }]}
            >
              <Icon size={18} color={theme.oliveText} />
            </View>
          ) : undefined
        }
      >
        <Text style={[styles.title, { color: theme.textPrimary }]}>{titleNl}</Text>
        <Text style={[styles.detail, { color: theme.textSecondary }]}>{detailNl}</Text>
      </NavRowCard>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginBottom: 14,
  },
  icon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 15,
    lineHeight: 20,
  },
  detail: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 2,
  },
});
