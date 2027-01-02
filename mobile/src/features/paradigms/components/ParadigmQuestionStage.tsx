import React, { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { BookOpen, CheckCircle2, Mic, XCircle } from "lucide-react-native";
import { Pill, PILL_ROW_HIT_SLOP, SurfaceCard } from "@suryoye-ui";
import { PhoneticTypeInput } from "../../../components/exercises/PhoneticTypeInput";
import { SertoTileBuilder } from "../../../components/exercises/SertoTileBuilder";
import type {
  ParadigmEntry,
  ParadigmFormEntry,
} from "../../../core/db/repositories/ParadigmRepository";
import type { ScriptDisplayMode } from "../../../core/preferences/userPreferencesModel";
import type { WordRow } from "../../../db/schema";
import { suraytAudio } from "../../../engine/audio";
import { cleanLatinDisplay, cleanSertoDisplay } from "../../../engine/suraytLinguistics";
import type { SuryoyeTheme } from "../../../theme/colors";
import { getSertoTextStyle, padSertoText, SURAYT_FONTS } from "../../../theme/typography";
import { AudioPromptCard } from "../../quiz/components/AudioPromptCard";
import { QuizOptionList, type QuizOptionItem } from "../../quiz/components/QuizOptionList";
import { formatParadigmWrongFeedbackNl, type ParadigmQuestionStep } from "../model/paradigmLessonBuilder";
import type { ParadigmStepFeedback } from "../model/paradigmPracticeMachine";
import {
  evaluateParadigmSertoTiles,
  evaluateParadigmTyping,
  type ParadigmEvaluationResult,
  type ParadigmSiblingContext,
} from "../model/paradigmTypingEvaluator";

const STIMULUS_SERTO_STYLE = getSertoTextStyle("lg", false);

interface ParadigmQuestionStageProps {
  entry: ParadigmEntry;
  step: ParadigmQuestionStep;
  feedback: ParadigmStepFeedback | null;
  scriptMode: ScriptDisplayMode;
  isKeyboardVisible: boolean;
  theme: SuryoyeTheme;
  /** Optional sibling tense for cross-tense diagnosis in SRS turns. */
  siblingContext?: ParadigmSiblingContext;
  /** Optional context pill (e.g. "Rijtje: willen (1/3)" in SRS). */
  contextPillLabel?: string | null;
  /** Optional Phase 5 cheat-sheet opener (rendered only when allowCheatSheet is true). */
  onOpenCheatSheet?: () => void;
  /** Optional Phase 5 verified rule sentence shown in wrong feedback. */
  extraFeedbackRuleNl?: string | null;
  onSubmitAnswer: (payload: {
    isCorrect: boolean;
    verdict: ParadigmEvaluationResult["verdict"];
    matchedOtherForm: ParadigmFormEntry | null;
    matchedOtherTense: "present" | "past" | null;
    selectedOptionId?: string | null;
  }) => void;
}

function formToVirtualWord(form: ParadigmFormEntry): WordRow {
  return {
    id: `${form.paradigmId}_${form.person}`,
    lessonId: null,
    sourceSection: null,
    suraytLat: form.suraytLat,
    suraytLatSearch: form.suraytLat,
    suraytSerto: form.suraytSerto,
    suraytSertoUnvocalized: form.suraytSerto,
    rootRadicals: null,
    partOfSpeech: "verb",
    gender: null,
    pluralLat: null,
    pluralSerto: null,
    translationNl: form.translationNl,
    translationEn: "",
    translationDe: "",
    audioUrl: form.audioUrl,
    audioAltUrl: form.audioAltUrl,
    audioVerified: form.audioUrl ? 1 : 0,
    audioLocal: null,
    category: "alledaags",
    priorityTier: 2,
  };
}

/**
 * Reusable question view for both paradigm lessons and SRS paradigm turns.
 * Uses strict paradigm evaluation for typing and Serto tiles so another person
 * in the same paradigm is diagnosed as `wrong_person` rather than accepted as a typo.
 */
export const ParadigmQuestionStage: React.FC<ParadigmQuestionStageProps> = ({
  entry,
  step,
  feedback,
  scriptMode,
  isKeyboardVisible,
  theme,
  siblingContext,
  contextPillLabel,
  onOpenCheatSheet,
  extraFeedbackRuleNl,
  onSubmitAnswer,
}) => {
  const isAnswered = feedback !== null;
  const virtualWord = useMemo(() => formToVirtualWord(step.targetForm), [step.targetForm]);
  const showSerto = scriptMode !== "latin_only";
  const sertoDisplay = padSertoText(cleanSertoDisplay(step.targetForm.suraytSerto));
  const audioId = step.targetForm.wordId ?? `${step.targetForm.paradigmId}_${step.targetForm.person}`;
  const hasOwnAudio = Boolean(step.targetForm.audioUrl || step.targetForm.audioAltUrl);

  const handleSelectOption = (opt: QuizOptionItem) => {
    if (isAnswered) return;
    if (opt.isCorrect) {
      onSubmitAnswer({
        isCorrect: true,
        verdict: "exact",
        matchedOtherForm: null,
        matchedOtherTense: null,
        selectedOptionId: opt.id,
      });
      return;
    }

    const matchedSame = entry.forms.find((f) => `${f.paradigmId}_${f.person}` === opt.id) ?? null;
    const matchedSibling =
      !matchedSame && siblingContext
        ? (siblingContext.siblingForms.find((f) => `${f.paradigmId}_${f.person}` === opt.id) ?? null)
        : null;

    onSubmitAnswer({
      isCorrect: false,
      verdict: matchedSame || matchedSibling ? "wrong_person" : "wrong_spelling",
      matchedOtherForm: matchedSame ?? matchedSibling,
      matchedOtherTense: matchedSibling && siblingContext ? siblingContext.siblingTense : null,
      selectedOptionId: opt.id,
    });
  };

  const handleTileSubmit = (_ignoredCorrect: boolean, assembledSerto?: string) => {
    if (isAnswered) return;
    const evalRes = evaluateParadigmSertoTiles(
      assembledSerto ?? "",
      step.targetForm,
      entry.forms,
      siblingContext
    );
    onSubmitAnswer({
      isCorrect: evalRes.isCorrect,
      verdict: evalRes.verdict,
      matchedOtherForm: evalRes.matchedOtherForm,
      matchedOtherTense: evalRes.matchedOtherTense,
    });
  };

  const handleTypingEvaluate = (userInput: string) => {
    const evalRes = evaluateParadigmTyping(userInput, step.targetForm, entry.forms, siblingContext);
    // Return PhoneticTypingResult shape for PhoneticTypeInput's border coloring
    return {
      verdict: evalRes.isCorrect ? (evalRes.verdict === "almost" ? "almost" : "exact") : "wrong",
      isCorrect: evalRes.isCorrect,
      expectedDisplay: evalRes.expectedDisplay,
      _fullEval: evalRes,
    } as {
      verdict: "exact" | "almost" | "wrong";
      isCorrect: boolean;
      expectedDisplay: string;
      _fullEval: ParadigmEvaluationResult;
    };
  };

  const handleTypingSubmit = (res: {
    verdict: "exact" | "almost" | "wrong";
    isCorrect: boolean;
    expectedDisplay: string;
    _fullEval?: ParadigmEvaluationResult;
  }) => {
    if (isAnswered) return;
    const full = res._fullEval;
    onSubmitAnswer({
      isCorrect: full ? full.isCorrect : res.isCorrect,
      verdict: full ? full.verdict : res.isCorrect ? "exact" : "wrong_spelling",
      matchedOtherForm: full?.matchedOtherForm ?? null,
      matchedOtherTense: full?.matchedOtherTense ?? null,
    });
  };

  const promptTitle =
    step.questionType === "audio_recognize"
      ? "Luister en kies de juiste vorm"
      : step.questionType === "surayt_to_nl"
        ? "Wie of wat staat hier?"
        : step.questionType === "serto_tile_build"
          ? "Bouw de juiste vorm in Serto"
          : "Typ de juiste vorm in het Surayt";

  const wrongDetailText =
    feedback && !feedback.isCorrect
      ? formatParadigmWrongFeedbackNl(
          feedback.verdict === "wrong_person" ? "wrong_person" : "wrong_spelling",
          step.targetForm,
          feedback.matchedOtherForm,
          feedback.matchedOtherTense,
          entry.paradigm.tense
        )
      : null;

  return (
    <View style={styles.container}>
      <View style={styles.metaRow}>
        <Text style={[styles.promptLabel, { color: theme.textMuted }]}>{promptTitle}</Text>
        <View style={styles.metaRight}>
          {contextPillLabel && <Pill label={contextPillLabel} tone="neutral" size="xs" />}
          {step.allowCheatSheet && onOpenCheatSheet && !isAnswered && (
            <Pill
              label="Bekijk patroon"
              tone="neutral"
              size="sm"
              bordered
              haptic
              hitSlop={PILL_ROW_HIT_SLOP}
              leadingIcon={<BookOpen size={12} color={theme.textSecondary} />}
              onPress={onOpenCheatSheet}
            />
          )}
        </View>
      </View>

      {step.questionType === "surayt_to_nl" && (
        <>
          <SurfaceCard tone="elevated" padding="lg" style={styles.stimulusCard}>
            {showSerto && sertoDisplay.length > 0 && (
              <Text style={[STIMULUS_SERTO_STYLE, styles.stimulusSerto, { color: theme.textPrimary }]}>
                {sertoDisplay}
              </Text>
            )}
            <Text style={[styles.stimulusLatin, { color: theme.textPrimary }]}>
              {cleanLatinDisplay(step.targetForm.suraytLat)}
            </Text>
          </SurfaceCard>
          <QuizOptionList
            options={step.options}
            isAnswered={isAnswered}
            selectedOptionId={feedback?.selectedOptionId ?? null}
            onSelect={handleSelectOption}
          />
        </>
      )}

      {step.questionType === "audio_recognize" && (
        <>
          <AudioPromptCard
            itemId={audioId}
            onPlayNormal={() =>
              suraytAudio.playPronunciation(
                audioId,
                step.targetForm.audioUrl,
                1.0,
                step.targetForm.audioAltUrl
              )
            }
            onPlaySlow={() =>
              suraytAudio.playPronunciation(
                audioId,
                step.targetForm.audioUrl,
                0.7,
                step.targetForm.audioAltUrl
              )
            }
          />
          <QuizOptionList
            options={step.options}
            isAnswered={isAnswered}
            selectedOptionId={feedback?.selectedOptionId ?? null}
            onSelect={handleSelectOption}
          />
        </>
      )}

      {step.questionType === "serto_tile_build" && (
        <SertoTileBuilder
          key={step.stepKey}
          word={virtualWord}
          disabled={isAnswered}
          extraDistractorTiles={step.extraDistractorTiles}
          onSubmit={handleTileSubmit}
        />
      )}

      {step.questionType === "latin_type" && (
        <PhoneticTypeInput
          key={step.stepKey}
          word={virtualWord}
          disabled={isAnswered}
          isKeyboardVisible={isKeyboardVisible}
          evaluateInput={handleTypingEvaluate}
          onSubmit={handleTypingSubmit}
        />
      )}

      {feedback && (
        <SurfaceCard
          tone="elevated"
          padding="md"
          style={[
            styles.feedbackCard,
            {
              backgroundColor: feedback.isCorrect ? theme.oliveSoft : theme.primarySoft,
              borderColor: feedback.isCorrect ? theme.olive : theme.error,
            },
          ]}
        >
          <View style={styles.feedbackHeader}>
            {feedback.isCorrect ? (
              <CheckCircle2 size={18} color={theme.oliveText} />
            ) : (
              <XCircle size={18} color={theme.errorText} />
            )}
            <Text
              style={[
                styles.feedbackTitle,
                { color: feedback.isCorrect ? theme.oliveText : theme.errorText },
              ]}
            >
              {feedback.isCorrect
                ? feedback.verdict === "almost"
                  ? "Bijna exact!"
                  : "Goed!"
                : feedback.verdict === "wrong_person"
                  ? "Andere vorm uit dit rijtje"
                  : "Nog niet helemaal"}
            </Text>
          </View>

          {wrongDetailText && (
            <Text style={[styles.feedbackBody, { color: theme.textPrimary }]}>
              {wrongDetailText}
            </Text>
          )}

          {!feedback.isCorrect && extraFeedbackRuleNl && (
            <Text style={[styles.feedbackRule, { color: theme.textSecondary }]}>
              {extraFeedbackRuleNl}
            </Text>
          )}

          {!hasOwnAudio && (
            <View style={styles.hardopRow}>
              <Mic size={13} color={theme.textSecondary} />
              <Text style={[styles.hardopText, { color: theme.textSecondary }]}>
                Zeg hardop na: {cleanLatinDisplay(step.targetForm.suraytLat)} ({step.targetForm.translationNl})
              </Text>
            </View>
          )}
        </SurfaceCard>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: 14,
  },
  metaRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  metaRight: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
  },
  promptLabel: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
    flexShrink: 1,
  },
  stimulusCard: {
    alignItems: "center",
    gap: 6,
  },
  stimulusSerto: {
    textAlign: "center",
  },
  stimulusLatin: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 20,
    textAlign: "center",
  },
  feedbackCard: {
    borderWidth: 1.2,
    gap: 6,
  },
  feedbackHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  feedbackTitle: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 14,
    flexShrink: 1,
  },
  feedbackBody: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
    lineHeight: 19,
  },
  feedbackRule: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    lineHeight: 17,
  },
  hardopRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 6,
    marginTop: 2,
  },
  hardopText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    flex: 1,
    flexShrink: 1,
  },
});
