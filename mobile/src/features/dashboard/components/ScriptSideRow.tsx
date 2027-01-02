import { StyleSheet, Text, View } from "react-native";
import { NavRowCard } from "@suryoye-ui";
import type { ScriptNextAction } from "../../../engine/learningProgressModel";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";
import { getScriptWording } from "../../../engine/scriptWording";

interface ScriptSideRowProps {
  action: ScriptNextAction;
  onPress: () => void;
}

/** One calm row under the main step, for the script that runs beside the conversations. */
export function ScriptSideRow({ action, onPress }: ScriptSideRowProps) {
  const theme = useSuryoyeTheme();
  const isLesson = action.kind === "script_lesson";
  const titleNl = isLesson
    ? `Schriftles ${action.lesson.order}: ${action.lesson.dashboardTitleNl}`
    : getScriptWording().examTitleNl;
  const detailNl = isLesson
    ? `Leer Serto lezen, ongeveer ${action.lesson.estimatedMinutes} min`
    : action.needsRemediation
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
