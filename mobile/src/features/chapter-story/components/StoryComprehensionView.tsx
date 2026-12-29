import React, { useMemo } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { ArrowLeft, ArrowRight } from "lucide-react-native";
import { BottomDock, NoticeBox, Pill, SuryoyeButton } from "@suryoye-ui";
import { useSuryoyeTheme } from "../../../theme/colors";
import { centeredContentStyle } from "../../../theme/layout";
import { SURAYT_FONTS } from "../../../theme/typography";
import { QuizOptionItem, QuizOptionList } from "../../quiz/components/QuizOptionList";
import type { ShuffledStoryQuestion } from "../model/chapterStoryModel";

interface StoryComprehensionViewProps {
  questions: readonly ShuffledStoryQuestion[];
  questionIndex: number;
  answersByQuestionId: Record<string, string>;
  bottomInset?: number;
  onSelectAnswer: (questionId: string, optionNl: string) => void;
  onAdvance: () => void;
  onReturnToStory: () => void;
}

/**
 * Step 3 of Chapter Story Mode: 2 shuffled Dutch comprehension questions with
 * calm explanatory feedback and return-to-story support that preserves answers.
 */
export const StoryComprehensionView: React.FC<StoryComprehensionViewProps> = ({
  questions,
  questionIndex,
  answersByQuestionId,
  bottomInset = 0,
  onSelectAnswer,
  onAdvance,
  onReturnToStory,
}) => {
  const theme = useSuryoyeTheme();
  const current = questions[questionIndex];
  const optionItems: QuizOptionItem[] = useMemo(
    () =>
      current
        ? current.optionsNl.map((option) => ({
            id: option,
            labelPrimary: option,
            isCorrect: option === current.correctOptionNl,
          }))
        : [],
    [current]
  );

  if (!current) return null;

  const selectedOption = answersByQuestionId[current.id] ?? null;
  const isAnswered = selectedOption !== null;
  const isCorrect = selectedOption === current.correctOptionNl;
  const isLast = questionIndex + 1 >= questions.length;

  return (
    <View style={styles.questionContainer}>
      <ScrollView
        contentContainerStyle={[
          styles.questionScroll,
          // Once answered, the dock below owns the inset.
          !isAnswered && { paddingBottom: 24 + bottomInset },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.topMetaRow}>
          <Text style={[styles.qCounter, { color: theme.primaryText }]}>
            Vraag {questionIndex + 1} van {questions.length}
          </Text>
          <Pill
            label="Terug naar verhaal"
            size="sm"
            tone="elevated"
            bordered
            onPress={onReturnToStory}
            leadingIcon={<ArrowLeft size={13} color={theme.textSecondary} />}
          />
        </View>

        <Text style={[styles.promptText, { color: theme.textPrimary }]}>{current.promptNl}</Text>

        <QuizOptionList
          options={optionItems}
          isAnswered={isAnswered}
          selectedOptionId={selectedOption}
          onSelect={(opt) => onSelectAnswer(current.id, opt.labelPrimary)}
        />

        {isAnswered && (
          <NoticeBox
            tone={isCorrect ? "success" : "error"}
            live
            title={isCorrect ? "Goed begrepen" : "Niet helemaal"}
            style={styles.feedbackBox}
          >
            {current.explanationNl}
          </NoticeBox>
        )}
      </ScrollView>

      {isAnswered && (
        <BottomDock bottomInset={bottomInset}>
          <SuryoyeButton
            label={isLast ? "Afronden" : "Volgende vraag"}
            variant="primary"
            trailingIcon={<ArrowRight size={18} color={theme.onPrimary} />}
            accessibilityLabel={isLast ? "Afronden" : "Volgende vraag"}
            onPress={onAdvance}
            style={styles.fullWidthBtn}
          />
        </BottomDock>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  questionContainer: { flex: 1 },
  questionScroll: {
    ...centeredContentStyle,
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 24,
    gap: 14,
  },
  topMetaRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  qCounter: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
    letterSpacing: 0.5,
    flexShrink: 1,
  },
  promptText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 19,
    lineHeight: 26,
  },
  feedbackBox: {
    marginTop: 4,
  },
  fullWidthBtn: { width: "100%" },
});
