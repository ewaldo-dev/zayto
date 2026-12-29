import React, { useCallback, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { EyeOff } from "lucide-react-native";
import { alphabetRepository } from "../../core/db/repositories";
import { triggerSelectionHaptic } from "../../core/utils/hapticsUtils";
import { suraytAudio } from "../../engine/audio";
import { navigateBackOrReplace } from "../../engine/backNavigation";
import { SertoContextualForm } from "../../engine/suraytLinguistics";
import { useSuryoyeTheme } from "../../theme/colors";
import { padSertoText, SURAYT_FONTS } from "../../theme/typography";
import { WritingTrainerScreen } from "../writing/components/WritingTrainerScreen";
import {
  buildLetterTarget,
  formatContextualLetterDisplay,
} from "../writing/engine/writingTargetBuilder";
import { useWritingTrainer } from "../writing/hooks/useWritingTrainer";
import type { WritingStage } from "../writing/model/writingTypes";
import { getCardAudioTarget, getLetterSoundSummaryNl } from "./model/alphabetHubModel";

const DUAL_FORMS: readonly { key: SertoContextualForm; labelNl: string }[] = [
  { key: "isolated", labelNl: "Los" },
  { key: "initial", labelNl: "Begin" },
  { key: "medial", labelNl: "Midden" },
  { key: "final", labelNl: "Einde" },
];

const RIGHT_ONLY_FORMS: readonly { key: SertoContextualForm; labelNl: string }[] = [
  { key: "isolated", labelNl: "Los / begin" },
  { key: "final", labelNl: "Midden / einde" },
];

const LETTER_STAGE_HINTS: Record<WritingStage, string> = {
  guided: "Teken de letter netjes over van rechts naar links.",
  copy: "Schrijf de letter na op het lege veld.",
  freehand: "Schrijf de letter uit je hoofd op de basislijn (rechts naar links).",
};

/**
 * Interactive Serto letter writing screen (Overtekenen -> Naschrijven -> Vrij),
 * thin domain wrapper over WritingTrainerScreen launched from LetterDetailModal.
 */
export default function LetterWritingScreen() {
  const theme = useSuryoyeTheme();
  const router = useRouter();
  const { letterId } = useLocalSearchParams<{ letterId?: string }>();

  const letter = useMemo(() => {
    const all = alphabetRepository.getAllLetters("syriac");
    return all.find((item) => item.id === letterId) ?? all[0] ?? null;
  }, [letterId]);

  const formOptions = letter?.joiningType === "right_only" ? RIGHT_ONLY_FORMS : DUAL_FORMS;
  const [trackedLetterId, setTrackedLetterId] = useState<string | null>(letter?.id ?? null);
  const [selectedForm, setSelectedForm] = useState<SertoContextualForm>("isolated");

  const currentLetterId = letter?.id ?? null;
  if (currentLetterId !== trackedLetterId) {
    setTrackedLetterId(currentLetterId);
    setSelectedForm("isolated");
  }

  const activeForm: SertoContextualForm = formOptions.some((o) => o.key === selectedForm)
    ? selectedForm
    : "isolated";

  const target = useMemo(() => {
    if (!letter) return null;
    return buildLetterTarget(letter.sertoIsolated, { form: activeForm });
  }, [activeForm, letter]);

  const audioTarget = letter ? getCardAudioTarget(letter) : null;
  const soundSummary = letter ? getLetterSoundSummaryNl(letter) : "";

  const handleBack = useCallback(() => {
    navigateBackOrReplace(router, "/alphabet");
  }, [router]);

  const trainer = useWritingTrainer({
    target,
    trackedItemId: currentLetterId,
    stepType: "letter_write",
    stageHints: LETTER_STAGE_HINTS,
    recordConfig: letter
      ? {
          itemId: letter.id,
          itemType: "letter",
          skillPillar: "serto_reading",
          recordKey: `${letter.id}:${activeForm}`,
          shouldRecord: true,
          explicitRating: 3,
        }
      : null,
    completedPrimaryLabel: "Klaar",
    onCompletedPrimaryPress: handleBack,
  });

  const hideFormPreview = trainer.ctrl.stage === "freehand" && trainer.ctrl.evaluation === null;

  const promptSlot = letter ? (
    <View style={styles.formStrip} accessibilityRole="radiogroup">
      {formOptions.map((opt) => {
        const isSelected = activeForm === opt.key;
        const previewGlyph = formatContextualLetterDisplay(letter.sertoIsolated, opt.key);
        return (
          <Pressable
            key={opt.key}
            onPress={() => {
              triggerSelectionHaptic();
              trainer.resetForSelectionChange();
              setSelectedForm(opt.key);
            }}
            accessibilityRole="radio"
            accessibilityState={{ selected: isSelected, checked: isSelected }}
            accessibilityLabel={`Vorm: ${opt.labelNl}`}
            style={({ pressed }) => [
              styles.formTile,
              {
                backgroundColor: isSelected ? theme.surfaceElevated : theme.surface,
                borderColor: isSelected ? theme.primary : theme.border,
                borderWidth: isSelected ? 1.5 : 1,
                opacity: pressed ? 0.85 : 1,
              },
            ]}
          >
            {hideFormPreview ? (
              <View style={styles.formTileHiddenGlyph}>
                <EyeOff size={18} color={isSelected ? theme.primaryText : theme.textMuted} />
              </View>
            ) : (
              <Text
                style={[
                  styles.formTileGlyph,
                  { color: isSelected ? theme.primaryText : theme.textPrimary },
                ]}
              >
                {padSertoText(previewGlyph)}
              </Text>
            )}
            <Text
              style={[
                styles.formTileLabel,
                {
                  color: isSelected ? theme.primaryText : theme.textSecondary,
                  fontFamily: isSelected ? SURAYT_FONTS.latinBold : SURAYT_FONTS.latinRegular,
                },
              ]}
            >
              {opt.labelNl}
            </Text>
          </Pressable>
        );
      })}
    </View>
  ) : null;

  return (
    <WritingTrainerScreen
      hasTarget={Boolean(letter && target)}
      emptyMessageNl="Letter kon niet worden geladen."
      onBack={handleBack}
      title={`Schrijf: ${letter?.nameLat ?? ""}`}
      subtitle={soundSummary}
      audio={
        audioTarget
          ? {
              itemId: audioTarget.itemKey,
              accessibilityLabel: audioTarget.accessibilityLabelNl,
              onPress: () =>
                suraytAudio.togglePronunciation(
                  audioTarget.itemKey,
                  audioTarget.audioUrl,
                  1.0,
                  audioTarget.audioAltUrl
                ),
            }
          : null
      }
      promptSlot={promptSlot}
      trainer={trainer}
      target={target}
      bodyPaddingHorizontal={16}
    />
  );
}

const styles = StyleSheet.create({
  formStrip: {
    flexDirection: "row",
    gap: 8,
  },
  formTile: {
    flex: 1,
    minWidth: 0,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 7,
    paddingHorizontal: 4,
    borderRadius: 14,
  },
  formTileGlyph: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 28,
    lineHeight: 44,
    paddingHorizontal: 4,
    includeFontPadding: true,
    writingDirection: "rtl",
    textAlign: "center",
  },
  formTileHiddenGlyph: {
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  formTileLabel: {
    fontSize: 11,
    textAlign: "center",
  },
});
