import React, { useCallback, useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Eye, EyeOff } from "lucide-react-native";
import { Pill, PILL_ROW_HIT_SLOP, SurfaceCard } from "@suryoye-ui";
import { paradigmRepository, wordRepository } from "../../core/db/repositories";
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
  const { wordId, paradigmId, person } = useLocalSearchParams<{
    wordId?: string;
    paradigmId?: string;
    person?: string;
  }>();

  const writableItem = useMemo(() => {
    if (wordId) {
      const found = wordRepository.getByIds([wordId])[0];
      if (!found) return null;
      return {
        key: found.id,
        recordWordId: found.id,
        suraytSerto: found.suraytSerto,
        suraytLat: found.suraytLat,
        translationNl: found.translationNl,
        audioUrl: found.audioUrl ?? null,
        audioAltUrl: found.audioAltUrl ?? null,
      };
    }
    if (paradigmId && person) {
      const form = paradigmRepository.getParadigmForm(paradigmId, person);
      if (!form) return null;
      return {
        key: `paradigm_${form.paradigmId}_${form.person}`,
        recordWordId: form.wordId,
        suraytSerto: form.suraytSerto,
        suraytLat: form.suraytLat,
        translationNl: form.translationNl,
        audioUrl: form.audioUrl,
        audioAltUrl: form.audioAltUrl,
      };
    }
    return null;
  }, [wordId, paradigmId, person]);

  const wordParts = useMemo(
    () => (writableItem?.suraytSerto ? extractWritableWordParts(writableItem.suraytSerto) : []),
    [writableItem]
  );

  const [trackedWordId, setTrackedWordId] = useState<string | null>(writableItem?.key ?? null);
  const [partIndex, setPartIndex] = useState(0);
  const [hintRevealed, setHintRevealed] = useState(false);

  const currentWordId = writableItem?.key ?? null;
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
    recordConfig: writableItem?.recordWordId
      ? {
          itemId: writableItem.recordWordId,
          itemType: "word",
          skillPillar: "grammar_roots",
          recordKey: writableItem.recordWordId,
          shouldRecord: !hasNextPart,
        }
      : null,
    completedPrimaryLabel: hasNextPart ? "Volgende woord" : "Klaar",
    onCompletedPrimaryPress: handleCompletedPrimaryPress,
    onResetTransientState: handleResetHint,
  });

  const latinDisplay = writableItem ? cleanLatinDisplay(writableItem.suraytLat) : "";
  const hasAudio = Boolean(writableItem && (writableItem.audioUrl || writableItem.audioAltUrl));

  const showPromptSerto = trainer.ctrl.stage !== "freehand" || trainer.ctrl.evaluation !== null;
  const hideLatinHint =
    trainer.ctrl.stage === "freehand" && trainer.ctrl.evaluation === null && !hintRevealed;

  const promptSlot = (
    <SurfaceCard tone="elevated" padding="sm" style={styles.promptCard}>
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
              haptic
              leadingIcon={<Eye size={13} color={theme.textSecondary} />}
              onPress={() => {
                setHintRevealed(true);
                trainer.markAssisted();
              }}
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
                haptic
                hitSlop={PILL_ROW_HIT_SLOP}
                onPress={() => {
                  trainer.resetForSelectionChange();
                  setPartIndex(idx);
                }}
              />
            );
          })}
        </View>
      )}
    </SurfaceCard>
  );

  return (
    <WritingTrainerScreen
      hasTarget={Boolean(writableItem && target)}
      emptyMessageNl="Woord kon niet worden geladen."
      onBack={handleBack}
      title={`Schrijf: ${writableItem ? (hideLatinHint ? writableItem.translationNl : latinDisplay) : ""}`}
      subtitle={writableItem && !hideLatinHint ? writableItem.translationNl : undefined}
      audio={
        writableItem && hasAudio
          ? {
              itemId: writableItem.recordWordId ?? writableItem.key,
              accessibilityLabel: "Beluister uitspraak",
              onPress: () => {
                if (hideLatinHint) trainer.markAssisted();
                suraytAudio.togglePronunciation(
                  writableItem.recordWordId ?? writableItem.key,
                  writableItem.audioUrl,
                  1.0,
                  writableItem.audioAltUrl
                );
              },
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
