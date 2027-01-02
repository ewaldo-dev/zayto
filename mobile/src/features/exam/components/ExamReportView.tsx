import React from "react";
import { StyleSheet } from "react-native";
import { ArrowRight, ShieldAlert } from "lucide-react-native";
import {
  NoticeBox,
  OliveCelebration,
  ResultHero,
  SectionHeader,
  SurfaceCard,
  SuryoyeButton,
  WordListRow,
} from "@suryoye-ui";
import type { ExamLevel } from "../../../core/config/examLevelOptions";
import {
  type WordExamQuestion,
  ExamEvaluation,
  isDialogueExamQuestion,
  isLetterExamQuestion,
} from "../../../engine/examEngine";
import { cleanLatinDisplay } from "../../../engine/suraytLinguistics";
import { useSuryoyeTheme } from "../../../theme/colors";
import { useExamCelebration } from "../../post-session/hooks/useSessionCelebration";
import { useStoreReviewPrompt } from "../../store-review/hooks/useStoreReviewPrompt";
import {
  buildExamFailReasonNl,
  buildExamScoreRows,
  buildExamTotalRow,
} from "../model/examResultModel";
import { ExamLevelChangeButton } from "./ExamLevelChangeButton";
import { ExamReportLayout } from "./ExamReportLayout";
import { PillarScoreCard } from "./PillarScoreCard";

interface ExamReportViewProps {
  examTitle: string;
  evaluation: ExamEvaluation;
  /** Level of this attempt, not the current setting. */
  examLevel: ExamLevel;
  canChangeExamLevel: boolean;
  isOutcomeSaved: boolean;
  abortReason: string | null;
  /** What this result changes for the learner, shown right under the score. */
  noteNl?: string;
  /** Absent when a repeat of a passed exam fails: the exam stays passed. */
  onStartRemediation?: () => void;
  nextActionLabel?: string;
  onNextAction?: () => void;
  onBack: () => void;
}

/** Beside the script, only a question that asked Serto proves that the learner can read it. */
function isSertoShown(
  { type }: WordExamQuestion,
  examScriptMode: ExamEvaluation["examScriptMode"]
): boolean {
  if (examScriptMode === "latin") return false;
  return (
    !examScriptMode ||
    examScriptMode === "serto_build" ||
    type === "serto_only_to_nl" ||
    type === "serto_tile_build"
  );
}

export const ExamReportView: React.FC<ExamReportViewProps> = ({
  examTitle,
  evaluation,
  examLevel,
  canChangeExamLevel,
  isOutcomeSaved,
  abortReason,
  noteNl,
  onStartRemediation,
  nextActionLabel,
  onNextAction,
  onBack,
}) => {
  const theme = useSuryoyeTheme();
  const isAborted = abortReason !== null;
  // Beside the script, an exam leaves out what it cannot ask yet, so that is no result to show.
  const shownPillars = evaluation.examScriptMode
    ? evaluation.pillarScores.filter((score) => score.total > 0)
    : evaluation.pillarScores;
  const olive = useExamCelebration(evaluation.passed && isOutcomeSaved);

  useStoreReviewPrompt({
    eligible: evaluation.passed,
    moment: "chapter_or_phase_exam_passed",
  });

  return (
    <ExamReportLayout
      hero={
        <>
          <ResultHero
            icon={
              evaluation.passed ? (
                <OliveCelebration {...olive} />
              ) : (
                <ShieldAlert size={40} color={theme.primaryText} />
              )
            }
            title={
              evaluation.passed
                ? "Toets gehaald!"
                : onStartRemediation
                  ? "Nog niet gehaald"
                  : "Deze keer niet gehaald"
            }
            kicker={examTitle}
            subtitle={buildExamFailReasonNl(evaluation, examLevel, isAborted)}
            tone={evaluation.passed ? "olive" : "primary"}
            size="lg"
          />
          {noteNl ? (
            <NoticeBox tone={evaluation.passed ? "success" : "neutral"} style={styles.note}>
              {noteNl}
            </NoticeBox>
          ) : null}
        </>
      }
      abortReason={abortReason}
      pillarScoreCard={
        <PillarScoreCard
          total={buildExamTotalRow(evaluation, examLevel, isAborted)}
          rows={buildExamScoreRows(shownPillars)}
        />
      }
      actions={
        <>
          {evaluation.passed && nextActionLabel && onNextAction && (
            <SuryoyeButton
              label={nextActionLabel}
              variant="growth"
              trailingIcon={ArrowRight}
              onPress={onNextAction}
              style={styles.fullWidthBtn}
            />
          )}

          {!evaluation.passed && onStartRemediation && (
            <SuryoyeButton
              label="Oefen mijn fouten (5 vragen)"
              variant="primary"
              trailingIcon={ArrowRight}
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

          {canChangeExamLevel && (
            <ExamLevelChangeButton
              attemptLevel={examLevel}
              questionCount={evaluation.totalQuestions}
            />
          )}
        </>
      }
    >
      {evaluation.missedQuestions.length > 0 && (
        <SurfaceCard tone="elevated" padding="md" style={styles.missedCard}>
          <SectionHeader
            variant="kicker"
            title={`Aandachtspunten (${evaluation.missedQuestions.length})`}
            style={styles.sectionLabel}
          />
          {evaluation.missedQuestions.map((q, idx) =>
            isLetterExamQuestion(q) ? (
              <WordListRow
                key={q.id}
                primaryText={`Klank: ${q.letter.soundNl}`}
                serto={q.letter.serto}
                sertoPosition="trailing"
                sertoVariant="sm"
                showDivider={idx < evaluation.missedQuestions.length - 1}
              />
            ) : isDialogueExamQuestion(q) ? (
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
                serto={isSertoShown(q, evaluation.examScriptMode) ? q.word.suraytSerto : undefined}
                sertoPosition="trailing"
                sertoVariant="sm"
                showDivider={idx < evaluation.missedQuestions.length - 1}
              />
            )
          )}
        </SurfaceCard>
      )}
    </ExamReportLayout>
  );
};

const styles = StyleSheet.create({
  sectionLabel: {
    marginBottom: 12,
  },
  missedCard: {
    width: "100%",
    marginBottom: 20,
  },
  note: { marginTop: 16 },
  fullWidthBtn: { width: "100%" },
});
