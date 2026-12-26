import React from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  AlertTriangle,
  ArrowRight,
  Award,
  CheckCircle2,
  ShieldAlert,
  XCircle,
} from "lucide-react-native";
import { ResultHero } from "../../../components/suryoye-ui/ResultHero";
import { SmoothProgressBar } from "../../../components/suryoye-ui/SmoothProgressBar";
import { SuryoyeButton } from "../../../components/suryoye-ui/SuryoyeButton";
import { WordListRow } from "../../../components/suryoye-ui/WordListRow";
import { useSuryoyeTheme } from "../../../theme/colors";
import { ExamEvaluation, isDialogueExamQuestion } from "../../../engine/examEngine";
import { cleanLatinDisplay } from "../../../engine/suraytLinguistics";

interface ExamReportViewProps {
  examTitle: string;
  evaluation: ExamEvaluation;
  abortReason: string | null;
  onStartRemediation: () => void;
  nextActionLabel?: string;
  onNextAction?: () => void;
  onBack: () => void;
}

export const ExamReportView: React.FC<ExamReportViewProps> = ({
  examTitle,
  evaluation,
  abortReason,
  onStartRemediation,
  nextActionLabel,
  onNextAction,
  onBack,
}) => {
  const theme = useSuryoyeTheme();

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: theme.background }]}
      edges={["top", "bottom"]}
    >
      <ScrollView contentContainerStyle={styles.reportScroll} showsVerticalScrollIndicator={false}>
        <ResultHero
          icon={
            evaluation.passed ? (
              <Award size={40} color={theme.oliveText} />
            ) : (
              <ShieldAlert size={40} color={theme.primaryText} />
            )
          }
          title={evaluation.passed ? "Toets gehaald!" : "Nog niet gehaald"}
          subtitle={`${examTitle}: ${evaluation.totalCorrect}/${evaluation.totalQuestions} goed (${evaluation.totalPct}%)`}
          tone={evaluation.passed ? "olive" : "primary"}
          size="lg"
          style={styles.hero}
        />

        {abortReason && (
          <View
            style={[
              styles.reasonBox,
              { backgroundColor: theme.primarySoft, borderColor: theme.error },
            ]}
          >
            <AlertTriangle size={16} color={theme.errorText} />
            <Text style={[styles.reasonText, { color: theme.errorText }]}>{abortReason}</Text>
          </View>
        )}

        <View
          style={[
            styles.pillarCard,
            { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
          ]}
        >
          <Text style={[styles.sectionLabel, { color: theme.textMuted }]}>
            SCORE PER VAARDIGHEID (MIN. 60% PER PIJLER, 80% TOTAAL)
          </Text>
          {evaluation.pillarScores.map((p) => (
            <View key={p.pillar} style={styles.pillarRow}>
              <View style={styles.pillarHeader}>
                <Text style={[styles.pillarName, { color: theme.textPrimary }]}>{p.label}</Text>
                <View style={styles.pillarRight}>
                  <Text
                    style={[
                      styles.pillarPct,
                      { color: p.passed ? theme.oliveText : theme.errorText },
                    ]}
                  >
                    {p.total > 0 ? `${p.pct}% (${p.correct}/${p.total})` : "-"}
                  </Text>
                  {p.passed ? (
                    <CheckCircle2 size={16} color={theme.oliveText} />
                  ) : (
                    <XCircle size={16} color={theme.errorText} />
                  )}
                </View>
              </View>
              <SmoothProgressBar
                fullWidth
                progressPct={Math.max(4, p.pct)}
                trackColor={theme.surface}
                fillColor={p.passed ? theme.olive : theme.error}
                height={6}
              />
            </View>
          ))}
        </View>

        {evaluation.missedQuestions.length > 0 && (
          <View
            style={[
              styles.missedCard,
              {
                backgroundColor: theme.surfaceElevated,
                borderColor: theme.border,
              },
            ]}
          >
            <Text style={[styles.sectionLabel, { color: theme.textMuted }]}>
              AANDACHTSPUNTEN ({evaluation.missedQuestions.length})
            </Text>
            {evaluation.missedQuestions.map((q, idx) =>
              isDialogueExamQuestion(q) ? (
                <WordListRow
                  key={q.id}
                  primaryText={q.sentence.translationNl}
                  secondaryText={cleanLatinDisplay(q.sentence.suraytLat)}
                  showDivider={idx < evaluation.missedQuestions.length - 1}
                />
              ) : (
                <WordListRow
                  key={q.id}
                  primaryText={q.word.translationNl}
                  secondaryText={cleanLatinDisplay(q.word.suraytLat)}
                  serto={q.word.suraytSerto}
                  sertoPosition="trailing"
                  sertoVariant="sm"
                  showDivider={idx < evaluation.missedQuestions.length - 1}
                />
              )
            )}
          </View>
        )}

        <View style={styles.reportActions}>
          {evaluation.passed && nextActionLabel && onNextAction && (
            <SuryoyeButton
              label={nextActionLabel}
              variant="growth"
              haptic="none"
              trailingIcon={<ArrowRight size={18} color={theme.onOlive} />}
              onPress={onNextAction}
              style={styles.fullWidthBtn}
            />
          )}

          {!evaluation.passed && (
            <SuryoyeButton
              label="Oefen mijn fouten (5 vragen)"
              variant="primary"
              haptic="none"
              trailingIcon={<ArrowRight size={18} color={theme.onPrimary} />}
              onPress={onStartRemediation}
              style={styles.fullWidthBtn}
            />
          )}

          <SuryoyeButton
            label="Terug"
            variant={evaluation.passed && !onNextAction ? "growth" : "secondary"}
            haptic="none"
            onPress={onBack}
            style={styles.fullWidthBtn}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  reportScroll: {
    width: "100%",
    maxWidth: 600,
    alignSelf: "center",
    paddingHorizontal: 20,
    paddingTop: 28,
    paddingBottom: 40,
    alignItems: "center",
  },
  hero: {
    marginBottom: 18,
  },
  reasonBox: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 16,
  },
  reasonText: { fontFamily: "NotoSans-Bold", fontSize: 13, flex: 1 },
  pillarCard: {
    width: "100%",
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    marginBottom: 16,
  },
  sectionLabel: {
    fontFamily: "NotoSans-Bold",
    fontSize: 11,
    letterSpacing: 0.8,
    marginBottom: 12,
  },
  pillarRow: { marginBottom: 12 },
  pillarHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  pillarName: { fontFamily: "NotoSans-Bold", fontSize: 14 },
  pillarRight: { flexDirection: "row", alignItems: "center", gap: 6 },
  pillarPct: { fontFamily: "NotoSans-Bold", fontSize: 13 },
  missedCard: {
    width: "100%",
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    marginBottom: 20,
  },
  reportActions: { width: "100%", gap: 10 },
  fullWidthBtn: { width: "100%" },
});
