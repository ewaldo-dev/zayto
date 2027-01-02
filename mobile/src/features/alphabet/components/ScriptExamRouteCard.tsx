import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Check, MapPin, SkipForward, type LucideIcon } from "lucide-react-native";
import { SurfaceCard } from "@suryoye-ui";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";
import { buildScriptRouteCopyNl } from "../model/scriptExamEntryModel";
import { getScriptWording } from "../../../engine/scriptWording";

interface ScriptExamRouteCardProps {
  lessonsDone: number;
  lessonsTotal: number;
}

/** Shows after passing Fasetoets 1 what happened to Part 1 and that Part 2 starts here. */
export const ScriptExamRouteCard: React.FC<ScriptExamRouteCardProps> = ({
  lessonsDone,
  lessonsTotal,
}) => {
  const theme = useSuryoyeTheme();
  const wording = getScriptWording();
  const copy = buildScriptRouteCopyNl(lessonsDone, lessonsTotal);

  const renderStop = (
    Icon: LucideIcon,
    iconColor: string,
    titleColor: string,
    titleNl: string,
    statusNl: string,
    hasLine: boolean
  ) => (
    <View style={styles.stop}>
      <View
        testID="route-rail"
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        style={styles.rail}
      >
        <Icon size={18} color={iconColor} />
        {hasLine && <View style={[styles.line, { backgroundColor: theme.railCompleted }]} />}
      </View>
      <View style={[styles.textColumn, hasLine && styles.textAboveLine]}>
        <Text style={[styles.title, { color: titleColor }]}>{titleNl}</Text>
        <Text style={[styles.status, { color: theme.textSecondary }]}>{statusNl}</Text>
      </View>
    </View>
  );

  return (
    <SurfaceCard
      testID="script-exam-route-card"
      padding="sm"
      accessibilityLabel={copy.accessibilityLabelNl}
      style={styles.card}
    >
      {renderStop(
        copy.isSkipped ? SkipForward : Check,
        copy.isSkipped ? theme.textMuted : theme.oliveText,
        theme.textSecondary,
        wording.partTitleNl,
        copy.partOneStatusNl,
        true
      )}
      {renderStop(
        MapPin,
        theme.oliveText,
        theme.textPrimary,
        copy.nextPartTitleNl,
        wording.nextStopStatusNl,
        false
      )}
    </SurfaceCard>
  );
};

const styles = StyleSheet.create({
  card: { width: "100%", marginTop: 14 },
  stop: { flexDirection: "row", gap: 10 },
  rail: { width: 18, alignItems: "center", paddingTop: 1 },
  line: { width: 2, flex: 1, marginVertical: 3, borderRadius: 1 },
  textColumn: { flex: 1, minWidth: 0 },
  textAboveLine: { paddingBottom: 10 },
  // No `lineHeight`: Android enlarges it less than the font, which cuts off the g and j.
  title: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 14 },
  status: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 13 },
});
