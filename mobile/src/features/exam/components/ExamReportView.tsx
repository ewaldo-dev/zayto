import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { ArrowRight, Award, ShieldAlert } from "lucide-react-native";
import { ResultHero, SuryoyeButton, WordListRow } from "@suryoye-ui";
import { ExamEvaluation, isDialogueExamQuestion } from "../../../engine/examEngine";
import { cleanLatinDisplay } from "../../../engine/suraytLinguistics";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";
import { useStoreReviewPrompt } from "../../store-review/hooks/useStoreReviewPrompt";
import { ExamReportLayout } from "./ExamReportLayout";
import { PillarScoreCard } from "./PillarScoreCard";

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

  useStoreReviewPrompt({
    eligible: evaluation.passed,
    moment: "chapter_or_phase_exam_passed",
  });

  return (
    <ExamReportLayout
      hero={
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
        />
      }
      abortReason={abortReason}
      pillarScoreCard={
        <PillarScoreCard
          sectionLabel="SCORE PER VAARDIGHEID (MIN. 60% PER PIJLER, 80% TOTAAL)"
          pillarScores={evaluation.pillarScores}
        />
      }
      actions={
        <>
          {evaluation.passed && nextActionLabel && onNextAction && (
            <SuryoyeButton
              label={nextActionLabel}
              variant="growth"
              trailingIcon={<ArrowRight size={18} color={theme.onOlive} />}
              onPress={onNextAction}
              style={styles.fullWidthBtn}
            />
          )}

          {!evaluation.passed && (
            <SuryoyeButton
              label="Oefen mijn fouten (5 vragen)"
              variant="primary"
              trailingIcon={<ArrowRight size={18} color={theme.onPrimary} />}
              onPress={onStartRemediation}
              style={styles.fullWidthBtn}
            />
          )}

          <SuryoyeButton
            label="Terug"
            variant={evaluation.passed && !onNextAction ? "growth" : "secondary"}
            onPress={onBack}
            style={styles.fullWidthBtn}
          />
        </>
      }
    >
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
    </ExamReportLayout>
  );
};

const styles = StyleSheet.create({
  sectionLabel: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11,
    letterSpacing: 0.8,
    marginBottom: 12,
  },
  missedCard: {
    width: "100%",
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    marginBottom: 20,
  },
  fullWidthBtn: { width: "100%" },
});
