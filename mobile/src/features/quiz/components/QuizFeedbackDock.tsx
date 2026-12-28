import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ArrowRight, CheckCircle2, RotateCcw, Volume2 } from "lucide-react-native";
import { useSuryoyeTheme } from "../../../theme/colors";
import { padSertoText } from "../../../theme/typography";
import { cleanSertoDisplay } from "../../../engine/suraytLinguistics";
import { SentenceRow, WordRow } from "../../../db/schema";
import { DualScriptText } from "../../../components/typography/DualScriptText";
import { SuryoyeButton } from "../../../components/suryoye-ui/SuryoyeButton";
import { useAppStore } from "../../../store/useAppStore";
import {
  QuizScriptContext,
  resolveQuizFeedbackScriptMode,
} from "../model/quizScriptDisplay";

interface QuizFeedbackDockProps {
  isCorrect: boolean;
  isRetry?: boolean;
  earnedXp: number;
  feedbackNote?: string | null;
  word?: WordRow;
  dialogueSentence?: SentenceRow;
  scriptCorrectAnswer?: { serto: string; sound: string; nameLat: string };
  scriptContext: QuizScriptContext;
  prefixLabel?: string;
  onReplayAudio?: () => void;
  onNext: () => void;
}

export const QuizFeedbackDock: React.FC<QuizFeedbackDockProps> = ({
  isCorrect,
  isRetry = false,
  earnedXp,
  feedbackNote,
  word,
  dialogueSentence,
  scriptCorrectAnswer,
  scriptContext,
  prefixLabel = "Juiste antwoord: ",
  onReplayAudio,
  onNext,
}) => {
  const theme = useSuryoyeTheme();
  const preference = useAppStore((s) => s.scriptMode);
  const scriptMode = resolveQuizFeedbackScriptMode(scriptContext, preference);
  const showWordSerto = scriptContext === "force_serto" || scriptMode !== "latin_only";
  const showWordLatin = scriptContext === "force_serto" || scriptMode !== "serto_only";

  const scriptMeta = scriptCorrectAnswer
    ? [scriptCorrectAnswer.sound.trim(), scriptCorrectAnswer.nameLat.trim()]
        .filter(Boolean)
        .join(", ")
    : "";

  const positiveVisualText =
    feedbackNote ?? (isRetry && earnedXp === 0 ? "Goed hersteld!" : "Goed!");
  const positiveAccessibilityLabel =
    isCorrect && earnedXp > 0
      ? feedbackNote
        ? `${feedbackNote}, +${earnedXp} XP`
        : `Goed! +${earnedXp} XP`
      : undefined;

  return (
    <View>
      <View style={styles.feedbackRow}>
        {isCorrect ? (
          <CheckCircle2 size={18} color={theme.oliveText} />
        ) : (
          <RotateCcw size={18} color={theme.errorText} />
        )}
        <Text
          accessibilityLabel={positiveAccessibilityLabel}
          style={[styles.feedbackText, { color: isCorrect ? theme.oliveText : theme.errorText }]}
        >
          {isCorrect ? (
            positiveVisualText
          ) : dialogueSentence ? (
            "Juiste zin:"
          ) : scriptCorrectAnswer ? (
            <>
              {"Juiste teken: "}
              <Text style={styles.feedbackSerto}>
                {padSertoText(cleanSertoDisplay(scriptCorrectAnswer.serto))}
              </Text>
              {scriptMeta ? ` (${scriptMeta})` : ""}
            </>
          ) : word ? (
            <>
              {prefixLabel}
              {showWordSerto ? (
                <Text style={styles.feedbackSerto}>
                  {padSertoText(cleanSertoDisplay(word.suraytSerto))}
                </Text>
              ) : null}
              {showWordSerto && showWordLatin ? ": " : showWordSerto ? " " : null}
              {showWordLatin ? word.suraytLat : null}
              {showWordLatin ? " " : null}
              {`(${word.translationNl})`}
            </>
          ) : null}
        </Text>
      </View>

      {dialogueSentence && (
        <View
          style={[
            styles.dialogueRecapCard,
            { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
          ]}
        >
          <View style={styles.dialogueRecapRow}>
            <View style={styles.dialogueRecapText}>
              <DualScriptText
                serto={dialogueSentence.suraytSerto}
                latin={dialogueSentence.suraytLat}
                forceMode={scriptMode}
                variant="md"
                align="left"
              />
            </View>
            {onReplayAudio && (
              <Pressable
                onPress={onReplayAudio}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Opnieuw luisteren"
                style={({ pressed }) => [
                  styles.replayIconBtn,
                  {
                    backgroundColor: theme.primarySoft,
                    opacity: pressed ? 0.75 : 1,
                  },
                ]}
              >
                <Volume2 size={18} color={theme.primaryText} />
              </Pressable>
            )}
          </View>
          <Text style={[styles.dialogueNlText, { color: theme.textSecondary }]}>
            {dialogueSentence.translationNl}
          </Text>
        </View>
      )}

      <SuryoyeButton
        label="Volgende"
        onPress={onNext}
        variant={isCorrect ? "growth" : "primary"}
        trailingIcon={<ArrowRight size={18} color={isCorrect ? theme.onOlive : theme.onPrimary} />}
        style={styles.nextBtn}
        labelStyle={styles.nextBtnText}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  feedbackRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 10,
  },
  feedbackText: {
    fontFamily: "NotoSans-Bold",
    fontSize: 14,
    flex: 1,
  },
  feedbackSerto: {
    fontFamily: "NotoSansSyriacWestern-Regular",
    fontSize: 22,
    lineHeight: Math.round(22 * 1.55),
    paddingHorizontal: 2,
    includeFontPadding: true,
    writingDirection: "rtl",
  },
  dialogueRecapCard: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
  },
  dialogueRecapRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  dialogueRecapText: {
    flex: 1,
  },
  replayIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  dialogueNlText: {
    fontFamily: "NotoSans-Regular",
    fontSize: 13,
    marginTop: 4,
  },
  nextBtn: {
    paddingVertical: 15,
    paddingHorizontal: 20,
  },
  nextBtnText: {
    fontFamily: "NotoSans-Bold",
    fontSize: 16,
  },
});
