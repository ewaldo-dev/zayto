import React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ArrowRight, Award, ClipboardCheck, RotateCcw, Sparkles } from "lucide-react-native";
import { ResultHero, ResultHeroTone } from "../../../components/suryoye-ui/ResultHero";
import { SummaryStatTile } from "../../../components/suryoye-ui/SummaryStatTile";
import { SuryoyeButton, SuryoyeButtonVariant } from "../../../components/suryoye-ui/SuryoyeButton";
import { useSuryoyeTheme } from "../../../theme/colors";
import { centeredContentStyle } from "../../../theme/layout";
import { LessonCompletionResolution } from "../model/lessonCompletionModel";

interface LessonSummaryViewProps {
  resolution: LessonCompletionResolution;
  wordCount: number;
  accuracy: number;
  sessionXp: number;
  isTransitioning?: boolean;
  onPrimaryAction: () => void;
  onSecondaryAction: () => void;
}

export const LessonSummaryView: React.FC<LessonSummaryViewProps> = ({
  resolution,
  wordCount,
  accuracy,
  sessionXp,
  isTransitioning = false,
  onPrimaryAction,
  onSecondaryAction,
}) => {
  const theme = useSuryoyeTheme();
  const { primaryAction, secondaryAction } = resolution;

  const isSaffron = primaryAction.tone === "saffron";
  const isOlive = primaryAction.tone === "olive";
  const primaryVariant: SuryoyeButtonVariant = isSaffron
    ? "saffron"
    : isOlive
      ? "growth"
      : "primary";
  const primaryInk = isTransitioning
    ? theme.disabledText
    : isSaffron
      ? theme.onSaffron
      : isOlive
        ? theme.onOlive
        : theme.onPrimary;

  const heroTone: ResultHeroTone =
    primaryAction.kind === "start_remediation" ? "primary" : isSaffron ? "saffron" : "olive";

  const renderBadgeIcon = () => {
    if (primaryAction.kind === "start_exam") {
      return <ClipboardCheck size={38} color={theme.oliveText} />;
    }
    if (primaryAction.kind === "go_to_learn_path" && isOlive) {
      return <Award size={38} color={theme.oliveText} />;
    }
    if (primaryAction.kind === "start_remediation") {
      return <RotateCcw size={36} color={theme.primaryText} />;
    }
    if (primaryAction.kind === "resume_exam") {
      return <ClipboardCheck size={38} color={theme.saffronText} />;
    }
    return <Sparkles size={38} color={theme.oliveText} />;
  };

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: theme.background }]}
      edges={["top", "bottom"]}
    >
      <ScrollView contentContainerStyle={styles.completeWrapper}>
        <ResultHero
          icon={renderBadgeIcon()}
          title={resolution.titleNl}
          subtitle={resolution.subtitleNl}
          tone={heroTone}
          size="lg"
          style={styles.hero}
        />

        {resolution.showStats && (
          <View style={styles.summaryRow}>
            <SummaryStatTile value={wordCount} label="Woorden" tone="olive" />
            <SummaryStatTile value={`${accuracy}%`} label="Goed" tone="primary" />
            <SummaryStatTile value={`+${sessionXp}`} label="XP" tone="saffron" />
          </View>
        )}

        <View style={styles.completeActions}>
          <SuryoyeButton
            label={primaryAction.labelNl}
            variant={primaryVariant}
            haptic="none"
            disabled={isTransitioning}
            trailingIcon={<ArrowRight size={18} color={primaryInk} />}
            accessibilityLabel={primaryAction.labelNl}
            onPress={onPrimaryAction}
            style={styles.fullWidthBtn}
          />

          {secondaryAction && (
            <SuryoyeButton
              label={secondaryAction.labelNl}
              variant="secondary"
              haptic="none"
              disabled={isTransitioning}
              accessibilityLabel={secondaryAction.labelNl}
              onPress={onSecondaryAction}
              style={styles.fullWidthBtn}
            />
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  completeWrapper: {
    flexGrow: 1,
    ...centeredContentStyle,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    paddingVertical: 20,
  },
  hero: {
    marginBottom: 24,
  },
  summaryRow: { flexDirection: "row", gap: 10, width: "100%", marginBottom: 28 },
  completeActions: { width: "100%", gap: 10 },
  fullWidthBtn: { width: "100%" },
});
