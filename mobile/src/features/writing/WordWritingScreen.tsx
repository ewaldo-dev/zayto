import React, { useCallback, useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Eye, EyeOff } from "lucide-react-native";
import { Pill, PILL_ROW_HIT_SLOP } from "../../components/suryoye-ui/Pill";
import { wordRepository } from "../../core/db/repositories";
import { triggerSelectionHaptic } from "../../core/utils/hapticsUtils";
import { suraytAudio } from "../../engine/audio";
import { navigateBackOrReplace } from "../../engine/backNavigation";
import { cleanLatinDisplay } from "../../engine/suraytLinguistics";
import { useSuryoyeTheme } from "../../theme/colors";
import { padSertoText, SURAYT_FONTS } from "../../theme/typography";
import { WritingTrainerScreen } from "./components/WritingTrainerScreen";
import { buildWordTarget, extractWritableWordParts } from "./engine/writingTargetBuilder";
import { useWritingTrainer } from "./hooks/useWritingTrainer";
import type { WritingStage } from "./model/writingTypes";

const WORD_STAGE_HINTS: Record<WritingStage, string> = {
  guided: "Teken het woord met klinkers netjes over (rechts naar links).",
  copy: "Schrijf het woord met klinkers na op het lege veld.",
  freehand: "Schrijf het woord met klinkers uit je hoofd (rechts naar links).",
};

/**
 * Interactive Serto word writing screen (Overtekenen -> Naschrijven -> Vrij),
 * thin domain wrapper over WritingTrainerScreen.
 * Automatically handles any word in surayt.db and splits multi-word phrases into steps.
 */
export default function WordWritingScreen() {
  const theme = useSuryoyeTheme();
  const router = useRouter();
  const { wordId } = useLocalSearchParams<{ wordId?: string }>();

  const word = useMemo(() => {
    if (!wordId) return null;
    return wordRepository.getByIds([wordId])[0] ?? null;
  }, [wordId]);

  const wordParts = useMemo(
    () => (word?.suraytSerto ? extractWritableWordParts(word.suraytSerto) : []),
    [word]
  );

  const [trackedWordId, setTrackedWordId] = useState<string | null>(word?.id ?? null);
  const [partIndex, setPartIndex] = useState(0);
  const [hintRevealed, setHintRevealed] = useState(false);

  const currentWordId = word?.id ?? null;
  if (currentWordId !== trackedWordId) {
    setTrackedWordId(currentWordId);
    setPartIndex(0);
    setHintRevealed(false);
  }

  const safePartIndex = Math.min(partIndex, Math.max(0, wordParts.length - 1));
  const activePart = wordParts[safePartIndex] ?? "";

  const target = useMemo(() => {
    if (!activePart) return null;
    return buildWordTarget(activePart);
  }, [activePart]);

  const hasNextPart = safePartIndex < wordParts.length - 1;

  const handleResetHint = useCallback(() => {
    setHintRevealed(false);
  }, []);

  const handleBack = useCallback(() => {
    navigateBackOrReplace(router, {
      pathname: "/(tabs)/dictionary",
      params: { section: "words" },
    });
  }, [router]);

  const handleCompletedPrimaryPress = useCallback(() => {
    if (hasNextPart) {
      triggerSelectionHaptic();
      setHintRevealed(false);
      setPartIndex((prev) => prev + 1);
    } else {
      handleBack();
    }
  }, [handleBack, hasNextPart]);

  const trainer = useWritingTrainer({
    target,
    trackedItemId: currentWordId,
    stepType: "word_write",
    stageHints: WORD_STAGE_HINTS,
    recordConfig: word
      ? {
          itemId: word.id,
          itemType: "word",
          skillPillar: "grammar_roots",
          recordKey: word.id,
          shouldRecord: !hasNextPart,
          explicitRating: hintRevealed ? 2 : 3,
        }
      : null,
    completedPrimaryLabel: hasNextPart ? "Volgende woord" : "Klaar",
    onCompletedPrimaryPress: handleCompletedPrimaryPress,
    onResetTransientState: handleResetHint,
  });

  const latinDisplay = word ? cleanLatinDisplay(word.suraytLat) : "";
  const hasAudio = Boolean(word && (word.audioUrl || word.audioAltUrl));

  const showPromptSerto = trainer.ctrl.stage !== "freehand" || trainer.ctrl.evaluation !== null;
  const hideLatinHint =
    trainer.ctrl.stage === "freehand" && trainer.ctrl.evaluation === null && !hintRevealed;

  const promptSlot = (
    <View
      style={[
        styles.promptCard,
        { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
      ]}
    >
      {showPromptSerto ? (
        <Text style={[styles.promptWord, { color: theme.primaryText }]}>
          {padSertoText(activePart)}
        </Text>
      ) : (
        <View style={styles.hiddenPromptWrap}>
          <View style={styles.hiddenPromptRow}>
            <EyeOff size={18} color={theme.textMuted} />
            <Text style={[styles.hiddenPromptText, { color: theme.textMuted }]}>
              Schrijf uit je hoofd
            </Text>
          </View>
          {hideLatinHint && (
            <Pill
              label="Toon klank"
              size="sm"
              tone="neutral"
              bordered
              accessibilityLabel="Toon klank"
              leadingIcon={<Eye size={13} color={theme.textSecondary} />}
              onPress={() => {
                triggerSelectionHaptic();
                setHintRevealed(true);
              }}
              style={{ alignSelf: "center" }}
            />
          )}
        </View>
      )}

      {wordParts.length > 1 && (
        <View style={styles.partRow}>
          {wordParts.map((part, idx) => {
            const isActive = idx === safePartIndex;
            return (
              <Pill
                key={`${part}_${idx}`}
                label={`Woord ${idx + 1}`}
                size="sm"
                tone={isActive ? "primary" : "neutral"}
                bordered
                selected={isActive}
                hitSlop={PILL_ROW_HIT_SLOP}
                onPress={() => {
                  triggerSelectionHaptic();
                  trainer.resetForSelectionChange();
                  setPartIndex(idx);
                }}
              />
            );
          })}
        </View>
      )}
    </View>
  );

  return (
    <WritingTrainerScreen
      hasTarget={Boolean(word && target)}
      emptyMessageNl="Woord kon niet worden geladen."
      onBack={handleBack}
      title={`Schrijf: ${word ? (hideLatinHint ? word.translationNl : latinDisplay) : ""}`}
      subtitle={word && !hideLatinHint ? word.translationNl : undefined}
      audio={
        word && hasAudio
          ? {
              itemId: word.id,
              accessibilityLabel: "Beluister uitspraak",
              onPress: () =>
                suraytAudio.togglePronunciation(word.id, word.audioUrl, 1.0, word.audioAltUrl),
            }
          : null
      }
      promptSlot={promptSlot}
      trainer={trainer}
      target={target}
      bodyPaddingHorizontal={12}
    />
  );
}

const styles = StyleSheet.create({
  promptCard: {
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    alignItems: "center",
    gap: 8,
  },
  promptWord: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 34,
    lineHeight: 52,
    paddingHorizontal: 8,
    includeFontPadding: true,
    writingDirection: "rtl",
    textAlign: "center",
  },
  hiddenPromptWrap: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    flexWrap: "wrap",
  },
  hiddenPromptRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  hiddenPromptText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 14,
  },
  partRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 8,
  },
});
