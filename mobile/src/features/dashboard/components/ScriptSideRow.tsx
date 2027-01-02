import { StyleSheet, Text, View } from "react-native";
import { NavRowCard } from "@suryoye-ui";
import type { ScriptExamAction } from "../../../engine/learningProgressModel";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";
import { getScriptWording } from "../../../engine/scriptWording";

interface ScriptSideRowProps {
  action: ScriptExamAction;
  onPress: () => void;
}

/** One calm row under the main step, for the script exam once its chapters are done. */
export function ScriptSideRow({ action, onPress }: ScriptSideRowProps) {
  const theme = useSuryoyeTheme();
  const titleNl = getScriptWording().examTitleNl;
  const detailNl = action.needsRemediation
    ? "Oefen eerst de tekens die je miste"
    : "Laat zien dat je Serto kunt lezen";

  return (
    <View style={styles.wrap}>
      <NavRowCard onPress={onPress} accessibilityLabel={`${titleNl}. ${detailNl}`}>
        <Text style={[styles.title, { color: theme.textPrimary }]}>{titleNl}</Text>
        <Text style={[styles.detail, { color: theme.textSecondary }]}>{detailNl}</Text>
      </NavRowCard>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: 12 },
  title: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 15, lineHeight: 20 },
  detail: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 13, lineHeight: 18, marginTop: 2 },
});
