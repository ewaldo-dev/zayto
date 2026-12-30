import React from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ArrowRight, ClipboardCheck, Clock, LockOpen, ShieldCheck } from "lucide-react-native";
import { BottomDock, ResultHero, SurfaceCard, SuryoyeButton } from "@suryoye-ui";
import { getDisplayPhaseNumber } from "../../../engine/learningPathMeta";
import type { PhaseProgressSummary } from "../../../engine/learningProgress";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";
import { buildEarlyStartOutcomesNl } from "../model/examEntryModel";

interface ExamEarlyStartViewProps {
  phase: PhaseProgressSummary;
  isLastPhase: boolean;
  onStart: () => void;
  onBack: () => void;
}

const OUTCOME_ICONS = [Clock, LockOpen, ShieldCheck] as const;

export const ExamEarlyStartView: React.FC<ExamEarlyStartViewProps> = ({
  phase,
  isLastPhase,
  onStart,
  onBack,
}) => {
  const theme = useSuryoyeTheme();
  const outcomes = buildEarlyStartOutcomesNl(phase, isLastPhase);

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: theme.background }]}
      edges={["top", "bottom"]}
    >
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <ResultHero
          icon={<ClipboardCheck size={32} color={theme.oliveText} />}
          title={`Fasetoets ${getDisplayPhaseNumber(phase.phase.id)}: ${phase.phase.title}`}
          subtitle="Je hebt nog niet alle lessen van deze fase gedaan. Ken je de stof al, dan kun je de toets nu doen."
        />
        <SurfaceCard tone="elevated" padding="md" style={styles.card}>
          {outcomes.map((outcome, idx) => {
            const Icon = OUTCOME_ICONS[idx];
            return (
              <View key={outcome} style={styles.outcomeRow}>
                <Icon size={20} color={theme.textSecondary} style={styles.outcomeIcon} />
                <Text style={[styles.outcomeText, { color: theme.textPrimary }]}>{outcome}</Text>
              </View>
            );
          })}
        </SurfaceCard>
      </ScrollView>
      <BottomDock>
        <SuryoyeButton
          label="Start fasetoets"
          variant="primary"
          trailingIcon={ArrowRight}
          onPress={onStart}
          style={styles.fullWidthBtn}
        />
        <SuryoyeButton
          label="Terug naar leerpad"
          variant="secondary"
          onPress={onBack}
          style={styles.fullWidthBtn}
        />
      </BottomDock>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  content: {
    width: "100%",
    maxWidth: 600,
    alignSelf: "center",
    paddingHorizontal: 20,
    paddingTop: 28,
    paddingBottom: 24,
  },
  card: { width: "100%", marginTop: 20, gap: 14 },
  outcomeRow: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  outcomeIcon: { marginTop: 1, flexShrink: 0 },
  outcomeText: {
    flex: 1,
    minWidth: 0,
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 15,
    lineHeight: 22,
  },
  fullWidthBtn: { width: "100%" },
});
