import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { ArrowLeft, ArrowRight, BookOpen, CheckCircle2, RotateCcw } from "lucide-react-native";
import { Pill } from "../../../components/suryoye-ui/Pill";
import { ResultHero } from "../../../components/suryoye-ui/ResultHero";
import { SuryoyeButton } from "../../../components/suryoye-ui/SuryoyeButton";
import type { StoryCompletionResult } from "../../../core/db/repositories";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";
import type { ShuffledStoryQuestion } from "../model/chapterStoryModel";

interface StoryComprehensionViewProps {
  storyTitleNl: string;
  questions: readonly ShuffledStoryQuestion[];
  questionIndex: number;
  answersByQuestionId: Record<string, string>;
  correctCount: number;
  isComplete: boolean;
  completionResult: StoryCompletionResult | null;
  onSelectAnswer: (questionId: string, optionNl: string) => void;
  onAdvance: () => void;
  onReturnToStory: () => void;
  onFinishToPath: () => void;
  onOpenPostReview: () => void;
  onRestartStory: () => void;
}

/**
 * Step 3 of Chapter Story Mode: 2 shuffled Dutch comprehension questions with
 * calm explanatory feedback, return-to-story support preserving answers, and
 * a Peak-End completion summary.
 */
export const StoryComprehensionView: React.FC<StoryComprehensionViewProps> = ({
  storyTitleNl,
  questions,
  questionIndex,
  answersByQuestionId,
  correctCount,
  isComplete,
  completionResult,
  onSelectAnswer,
  onAdvance,
  onReturnToStory,
  onFinishToPath,
  onOpenPostReview,
  onRestartStory,
}) => {
  const theme = useSuryoyeTheme();

  if (isComplete) {
    const total = questions.length;
    const allRight = correctCount === total;
    const awardedXp = completionResult?.awardedXp ?? 0;

    return (
      <View style={styles.completeWrap}>
        <ScrollView
          contentContainerStyle={styles.completeBody}
          showsVerticalScrollIndicator={false}
        >
          <ResultHero
            icon={<CheckCircle2 size={34} color={allRight ? theme.oliveText : theme.primaryText} />}
            kicker="VERHAAL AFGEROND"
            title={storyTitleNl}
            subtitle={`${correctCount} van ${total} begripsvragen goed`}
            tone={allRight ? "olive" : "primary"}
            size="md"
            bordered
          >
            {awardedXp > 0 && (
              <Pill
                label={`+${awardedXp} XP voor eerste afronding`}
                tone="olive"
                size="md"
                style={styles.xpPill}
              />
            )}
          </ResultHero>

          <Text style={[styles.completeNote, { color: theme.textSecondary }]}>
            {allRight
              ? "Je hebt de rode draad en details van dit Surayt-verhaal goed begrepen."
              : "Je hebt het hele verhaal doorgenomen. Lees het gerust nog eens rustig na met de audio erbij."}
          </Text>
        </ScrollView>

        <View style={styles.completeActions}>
          <SuryoyeButton
            label="Terug naar leerpad"
            variant="primary"
            haptic="none"
            trailingIcon={<ArrowRight size={18} color={theme.onPrimary} />}
            accessibilityLabel="Terug naar leerpad"
            onPress={onFinishToPath}
            style={styles.fullWidthBtn}
          />

          <SuryoyeButton
            label="Teruglezen met vertaling"
            variant="secondary"
            haptic="none"
            icon={<BookOpen size={16} color={theme.textPrimary} />}
            accessibilityLabel="Teruglezen met vertaling"
            onPress={onOpenPostReview}
            style={styles.fullWidthBtn}
          />

          <SuryoyeButton
            label="Verhaal opnieuw oefenen"
            variant="ghost"
            haptic="none"
            icon={<RotateCcw size={15} color={theme.textSecondary} />}
            accessibilityLabel="Verhaal opnieuw oefenen"
            onPress={onRestartStory}
            style={styles.fullWidthBtn}
            labelStyle={{ color: theme.textSecondary }}
          />
        </View>
      </View>
    );
  }

  const current = questions[questionIndex];
  if (!current) return null;

  const selectedOption = answersByQuestionId[current.id] ?? null;
  const isAnswered = selectedOption !== null;
  const isCorrect = selectedOption === current.correctOptionNl;
  const isLast = questionIndex + 1 >= questions.length;

  return (
    <View style={styles.questionContainer}>
      <ScrollView
        contentContainerStyle={styles.questionScroll}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.topMetaRow}>
          <Text style={[styles.qCounter, { color: theme.primaryText }]}>
            Vraag {questionIndex + 1} van {questions.length}
          </Text>
          <Pressable
            onPress={onReturnToStory}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Terug naar verhaal"
            style={[
              styles.backToStoryBtn,
              { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
            ]}
          >
            <ArrowLeft size={13} color={theme.textSecondary} />
            <BookOpen size={13} color={theme.textSecondary} />
            <Text style={[styles.backToStoryText, { color: theme.textSecondary }]}>
              Terug naar verhaal
            </Text>
          </Pressable>
        </View>

        <Text style={[styles.promptText, { color: theme.textPrimary }]}>{current.promptNl}</Text>

        <View style={styles.optionsList}>
          {current.optionsNl.map((option) => {
            const isSelected = selectedOption === option;
            const isOptionCorrect = option === current.correctOptionNl;

            let bg = theme.surfaceElevated;
            let border = theme.border;
            let textColor = theme.textPrimary;

            if (isAnswered) {
              if (isOptionCorrect) {
                bg = theme.oliveSoft;
                border = theme.olive;
                textColor = theme.oliveText;
              } else if (isSelected) {
                bg = theme.terracottaSoft;
                border = theme.error;
                textColor = theme.errorText;
              }
            }

            return (
              <Pressable
                key={option}
                onPress={() => onSelectAnswer(current.id, option)}
                disabled={isAnswered}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.optionCard,
                  {
                    backgroundColor: bg,
                    borderColor: border,
                    opacity: !isAnswered && pressed ? 0.8 : 1,
                  },
                ]}
              >
                <Text style={[styles.optionText, { color: textColor }]}>{option}</Text>
              </Pressable>
            );
          })}
        </View>

        {isAnswered && (
          <View
            style={[
              styles.feedbackBox,
              {
                backgroundColor: isCorrect ? theme.oliveSoft : theme.surfaceElevated,
                borderColor: isCorrect ? theme.olive : theme.border,
              },
            ]}
          >
            <Text
              style={[
                styles.feedbackTitle,
                { color: isCorrect ? theme.oliveText : theme.errorText },
              ]}
            >
              {isCorrect ? "Goed begrepen" : "Niet helemaal"}
            </Text>
            <Text style={[styles.feedbackBody, { color: theme.textSecondary }]}>
              {current.explanationNl}
            </Text>
          </View>
        )}
      </ScrollView>

      {isAnswered && (
        <View style={[styles.footerDock, { borderTopColor: theme.border }]}>
          <SuryoyeButton
            label={isLast ? "Afronden" : "Volgende vraag"}
            variant="primary"
            haptic="none"
            trailingIcon={<ArrowRight size={18} color={theme.onPrimary} />}
            accessibilityLabel={isLast ? "Afronden" : "Volgende vraag"}
            onPress={onAdvance}
            style={styles.fullWidthBtn}
          />
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  questionContainer: { flex: 1 },
  questionScroll: {
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 24,
    gap: 14,
  },
  topMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  qCounter: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
    letterSpacing: 0.5,
  },
  backToStoryBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  backToStoryText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11.5,
  },
  promptText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 19,
    lineHeight: 26,
  },
  optionsList: { gap: 10 },
  optionCard: {
    borderRadius: 14,
    borderWidth: 1.5,
    paddingHorizontal: 15,
    paddingVertical: 14,
  },
  optionText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 15,
    lineHeight: 21,
  },
  feedbackBox: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 4,
    marginTop: 4,
  },
  feedbackTitle: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 14 },
  feedbackBody: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 13.5, lineHeight: 20 },
  footerDock: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  completeWrap: {
    flex: 1,
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingTop: 28,
    paddingBottom: 20,
  },
  completeBody: {
    alignItems: "center",
    gap: 10,
  },
  xpPill: {
    alignSelf: "center",
    marginTop: 10,
  },
  completeNote: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 14,
    lineHeight: 21,
    textAlign: "center",
    paddingHorizontal: 10,
    marginTop: 4,
  },
  completeActions: { gap: 10 },
  fullWidthBtn: { width: "100%" },
});
