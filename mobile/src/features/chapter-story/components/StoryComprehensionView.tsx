import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { ArrowLeft, ArrowRight, BookOpen, CheckCircle2, RotateCcw } from "lucide-react-native";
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
          <View
            style={[
              styles.completeIcon,
              {
                backgroundColor: allRight ? theme.oliveSoft : theme.primarySoft,
                borderColor: allRight ? theme.olive : theme.primary,
              },
            ]}
          >
            <CheckCircle2 size={34} color={allRight ? theme.oliveText : theme.primaryText} />
          </View>

          <Text style={[styles.completeKicker, { color: theme.oliveText }]}>VERHAAL AFGEROND</Text>
          <Text style={[styles.completeTitle, { color: theme.textPrimary }]}>{storyTitleNl}</Text>
          <Text style={[styles.completeScore, { color: theme.textSecondary }]}>
            {correctCount} van {total} begripsvragen goed
          </Text>

          {awardedXp > 0 && (
            <View style={[styles.xpPill, { backgroundColor: theme.oliveSoft }]}>
              <Text style={[styles.xpPillText, { color: theme.oliveText }]}>
                +{awardedXp} XP voor eerste afronding
              </Text>
            </View>
          )}

          <Text style={[styles.completeNote, { color: theme.textSecondary }]}>
            {allRight
              ? "Je hebt de rode draad en details van dit Surayt-verhaal goed begrepen."
              : "Je hebt het hele verhaal doorgenomen. Lees het gerust nog eens rustig na met de audio erbij."}
          </Text>
        </ScrollView>

        <View style={styles.completeActions}>
          <Pressable
            onPress={onFinishToPath}
            accessibilityRole="button"
            accessibilityLabel="Terug naar leerpad"
            style={({ pressed }) => [
              styles.primaryBtn,
              { backgroundColor: theme.primary, opacity: pressed ? 0.88 : 1 },
            ]}
          >
            <Text style={[styles.primaryBtnText, { color: theme.onPrimary }]}>
              Terug naar leerpad
            </Text>
            <ArrowRight size={18} color={theme.onPrimary} />
          </Pressable>

          <Pressable
            onPress={onOpenPostReview}
            accessibilityRole="button"
            accessibilityLabel="Teruglezen met vertaling"
            style={({ pressed }) => [
              styles.secondaryBtn,
              {
                backgroundColor: theme.surfaceElevated,
                borderColor: theme.border,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            <BookOpen size={16} color={theme.textPrimary} />
            <Text style={[styles.secondaryBtnText, { color: theme.textPrimary }]}>
              Teruglezen met vertaling
            </Text>
          </Pressable>

          <Pressable
            onPress={onRestartStory}
            accessibilityRole="button"
            accessibilityLabel="Verhaal opnieuw oefenen"
            style={({ pressed }) => [styles.tertiaryBtn, { opacity: pressed ? 0.65 : 1 }]}
          >
            <RotateCcw size={15} color={theme.textSecondary} />
            <Text style={[styles.tertiaryBtnText, { color: theme.textSecondary }]}>
              Verhaal opnieuw oefenen
            </Text>
          </Pressable>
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
          <Pressable
            onPress={onAdvance}
            accessibilityRole="button"
            accessibilityLabel={isLast ? "Afronden" : "Volgende vraag"}
            style={({ pressed }) => [
              styles.primaryBtn,
              { backgroundColor: theme.primary, opacity: pressed ? 0.88 : 1 },
            ]}
          >
            <Text style={[styles.primaryBtnText, { color: theme.onPrimary }]}>
              {isLast ? "Afronden" : "Volgende vraag"}
            </Text>
            <ArrowRight size={18} color={theme.onPrimary} />
          </Pressable>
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
  completeIcon: {
    width: 68,
    height: 68,
    borderRadius: 34,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  completeKicker: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11,
    letterSpacing: 1.1,
  },
  completeTitle: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 21,
    textAlign: "center",
  },
  completeScore: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 15,
  },
  xpPill: {
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
    marginTop: 2,
  },
  xpPillText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12.5,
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
  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 16,
    paddingVertical: 15,
    paddingHorizontal: 20,
    minHeight: 52,
  },
  primaryBtnText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 16 },
  secondaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 13,
    paddingHorizontal: 18,
  },
  secondaryBtnText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 14 },
  tertiaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  tertiaryBtnText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 13.5 },
});
