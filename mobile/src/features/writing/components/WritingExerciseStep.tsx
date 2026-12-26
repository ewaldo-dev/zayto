import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Eye, PenOff, RotateCcw } from "lucide-react-native";
import { AudioIconButton } from "../../../components/suryoye-ui/AudioIconButton";
import { SuryoyeButton } from "../../../components/suryoye-ui/SuryoyeButton";
import { triggerSelectionHaptic } from "../../../core/utils/hapticsUtils";
import { suraytAudio } from "../../../engine/audio";
import { useAudioPlaybackState } from "../../../engine/useAudioPlaybackState";
import { useSuryoyeTheme } from "../../../theme/colors";
import { padSertoText, SURAYT_FONTS } from "../../../theme/typography";
import { useWritingController } from "../hooks/useWritingController";
import {
  WRITING_PASS_THRESHOLD,
  WritingEvaluationResult,
  WritingStage,
  WritingTarget,
} from "../model/writingTypes";
import { WritingCanvas } from "./WritingCanvas";

export interface WritingExerciseOutcome {
  passed: boolean;
  score: number;
  feedbackNl: string;
  usedHint?: boolean;
}

interface WritingExerciseStepProps {
  target: WritingTarget;
  stage: WritingStage;
  promptTitleNl: string;
  promptSubtitleNl?: string;
  hideSubtitleInFreehand?: boolean;
  audioItemId?: string;
  audioUrl?: string | null;
  audioAltUrl?: string | null;
  silentMode?: boolean;
  disabled?: boolean;
  onComplete: (outcome: WritingExerciseOutcome) => void;
  onSkipWritingSession?: () => void;
  onDrawingStateChange?: (drawing: boolean) => void;
}

const STAGE_BADGE_NL: Record<WritingStage, string> = {
  guided: "Overtekenen",
  copy: "Naschrijven",
  freehand: "Vrij",
};

interface ExerciseAudioButtonProps {
  itemId: string;
  audioUrl?: string | null;
  audioAltUrl?: string | null;
}

const ExerciseAudioButton: React.FC<ExerciseAudioButtonProps> = ({
  itemId,
  audioUrl,
  audioAltUrl,
}) => {
  const audioState = useAudioPlaybackState();
  const isPlaying = audioState.activeItemId === itemId && audioState.status === "playing";
  const isLoading = audioState.activeItemId === itemId && audioState.status === "loading";

  return (
    <AudioIconButton
      onPress={() => {
        suraytAudio.togglePronunciation(itemId, audioUrl ?? null, 1.0, audioAltUrl);
      }}
      playing={isPlaying}
      loading={isLoading}
      variant="surface"
      size="lg"
      hitSlop={8}
      accessibilityLabel={isPlaying ? "Stop audio" : "Beluister uitspraak"}
    />
  );
};

/**
 * Shared inline writing exercise step used across ScriptLessonScreen, AlphabetPracticeScreen,
 * LessonScreen, and ReviewSessionScreen. Uses the central 70% threshold (WRITING_PASS_THRESHOLD)
 * and offers a clean "Kan nu niet schrijven" escape hatch for learners on the go.
 */
export const WritingExerciseStep: React.FC<WritingExerciseStepProps> = ({
  target,
  stage,
  promptTitleNl,
  promptSubtitleNl,
  hideSubtitleInFreehand = false,
  audioItemId,
  audioUrl,
  audioAltUrl,
  silentMode = false,
  disabled = false,
  onComplete,
  onSkipWritingSession,
  onDrawingStateChange,
}) => {
  const theme = useSuryoyeTheme();
  const ctrl = useWritingController(target, stage);
  const [attempts, setAttempts] = useState(0);
  const [finalized, setFinalized] = useState(false);
  const [hintRevealed, setHintRevealed] = useState(false);

  const isLocked = disabled || finalized;
  const showSertoHint = stage !== "freehand" || isLocked || ctrl.evaluation !== null;
  const isSubtitleHidden =
    hideSubtitleInFreehand &&
    stage === "freehand" &&
    !isLocked &&
    ctrl.evaluation === null &&
    !hintRevealed;
  const hasAudio = !silentMode && Boolean(audioUrl || audioAltUrl);

  const handleCheck = () => {
    if (isLocked || !ctrl.hasInk) return;
    const result: WritingEvaluationResult | null = ctrl.checkDrawing();
    if (!result) return;
    setAttempts((prev) => prev + 1);
    if (result.tier === "pass") {
      setFinalized(true);
      onComplete({
        passed: true,
        score: result.totalScore,
        feedbackNl: `${result.feedbackNl} (${result.totalScore}%)`,
        usedHint: hintRevealed,
      });
    }
  };

  const handleGiveUp = () => {
    if (isLocked) return;
    triggerSelectionHaptic();
    const score = ctrl.evaluation?.totalScore ?? 0;
    setFinalized(true);
    onComplete({
      passed: false,
      score,
      feedbackNl: `Score ${score}% (nodig: ${WRITING_PASS_THRESHOLD}%). Bekijk de juiste vorm hierboven.`,
      usedHint: hintRevealed,
    });
  };

  const scoreTone =
    ctrl.evaluation?.tier === "pass"
      ? theme.success
      : ctrl.evaluation?.tier === "close"
        ? theme.terracotta
        : theme.error;
  const scoreOnTone =
    ctrl.evaluation?.tier === "pass"
      ? theme.onSuccess
      : ctrl.evaluation?.tier === "close"
        ? theme.onTerracotta
        : theme.onError;

  return (
    <View style={styles.container}>
      {/* Compact prompt card */}
      <View
        style={[
          styles.promptCard,
          { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
        ]}
      >
        <View style={styles.promptTextCol}>
          <View style={styles.badgeRow}>
            <View style={[styles.stagePill, { backgroundColor: theme.primarySoft }]}>
              <Text style={[styles.stagePillText, { color: theme.primaryText }]}>
                {STAGE_BADGE_NL[stage]}
              </Text>
            </View>
          </View>
          <Text style={[styles.promptTitle, { color: theme.textPrimary }]} numberOfLines={2}>
            {promptTitleNl}
          </Text>
          {Boolean(promptSubtitleNl) &&
            (isSubtitleHidden ? (
              <Pressable
                onPress={() => {
                  triggerSelectionHaptic();
                  setHintRevealed(true);
                }}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel="Toon klank"
                style={styles.hintToggleBtn}
              >
                <Eye size={13} color={theme.textMuted} />
                <Text style={[styles.hintToggleText, { color: theme.textMuted }]}>Toon klank</Text>
              </Pressable>
            ) : (
              <Text style={[styles.promptSub, { color: theme.textSecondary }]} numberOfLines={1}>
                {promptSubtitleNl}
              </Text>
            ))}
        </View>

        <View style={styles.promptRight}>
          {showSertoHint && (
            <Text style={[styles.promptSerto, { color: theme.primaryText }]}>
              {padSertoText(target.displaySerto)}
            </Text>
          )}
          {hasAudio && audioItemId && (
            <ExerciseAudioButton
              itemId={audioItemId}
              audioUrl={audioUrl}
              audioAltUrl={audioAltUrl}
            />
          )}
        </View>
      </View>

      {/* Shared interactive Serto canvas */}
      <WritingCanvas
        target={target}
        stage={ctrl.stage}
        userStrokes={ctrl.userStrokes}
        activeStroke={ctrl.activeStroke}
        isActiveOnGlyph={ctrl.isActiveOnGlyph}
        showComparisonOverlay={ctrl.evaluation !== null || isLocked}
        missedDiacritics={ctrl.evaluation?.missedDiacritics}
        disabled={isLocked}
        onStrokeStart={ctrl.handleStrokeStart}
        onStrokeMove={ctrl.handleStrokeMove}
        onStrokeEnd={ctrl.handleStrokeEnd}
        onDrawingStateChange={onDrawingStateChange}
      />

      {/* Live retry feedback when below 70% */}
      {ctrl.evaluation && !isLocked && (
        <View
          style={[
            styles.retryBanner,
            { backgroundColor: theme.surfaceElevated, borderColor: scoreTone },
          ]}
        >
          <View style={[styles.scorePill, { backgroundColor: scoreTone }]}>
            <Text style={[styles.scorePillText, { color: scoreOnTone }]}>
              {ctrl.evaluation.totalScore}%
            </Text>
          </View>
          <Text style={[styles.retryText, { color: theme.textPrimary }]}>
            {ctrl.evaluation.feedbackNl}
          </Text>
        </View>
      )}

      {/* Action row: Wis + Controleer (and optional Doorgaan after failed attempt) */}
      {!isLocked && (
        <View style={styles.actionRow}>
          <Pressable
            onPress={ctrl.resetCanvas}
            disabled={!ctrl.hasInk}
            accessibilityRole="button"
            accessibilityLabel="Wissen"
            accessibilityState={{ disabled: !ctrl.hasInk }}
            style={[
              styles.secondaryBtn,
              {
                backgroundColor: ctrl.hasInk ? theme.surfaceElevated : theme.disabledSurface,
                borderColor: theme.border,
              },
            ]}
          >
            <RotateCcw size={16} color={ctrl.hasInk ? theme.textPrimary : theme.disabledText} />
            <Text
              style={[
                styles.secondaryBtnText,
                { color: ctrl.hasInk ? theme.textPrimary : theme.disabledText },
              ]}
            >
              Wis
            </Text>
          </Pressable>

          {attempts >= 1 && ctrl.evaluation && ctrl.evaluation.tier !== "pass" && (
            <Pressable
              onPress={handleGiveUp}
              accessibilityRole="button"
              style={[
                styles.secondaryBtn,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              <Text style={[styles.secondaryBtnText, { color: theme.textSecondary }]}>
                Overslaan
              </Text>
            </Pressable>
          )}

          <SuryoyeButton
            label="Controleer"
            variant="primary"
            disabled={!ctrl.hasInk}
            onPress={handleCheck}
            style={styles.primaryBtn}
          />
        </View>
      )}

      {/* Temporary session skip ("Kan nu niet schrijven") */}
      {!isLocked && onSkipWritingSession && (
        <Pressable
          onPress={() => {
            triggerSelectionHaptic();
            onSkipWritingSession();
          }}
          hitSlop={8}
          accessibilityRole="button"
          style={styles.skipLink}
        >
          <PenOff size={14} color={theme.textMuted} />
          <Text style={[styles.skipLinkText, { color: theme.textMuted }]}>
            Kan nu niet schrijven
          </Text>
        </Pressable>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: "100%",
    gap: 10,
  },
  promptCard: {
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  promptTextCol: {
    flex: 1,
    gap: 2,
  },
  badgeRow: {
    flexDirection: "row",
    marginBottom: 2,
  },
  stagePill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  stagePillText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11,
  },
  promptTitle: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 17,
  },
  promptSub: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
  },
  hintToggleBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    alignSelf: "flex-start",
    paddingVertical: 2,
  },
  hintToggleText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
  },
  promptRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  promptSerto: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 32,
    lineHeight: 48,
    paddingHorizontal: 6,
    includeFontPadding: true,
    writingDirection: "rtl",
  },
  retryBanner: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 9,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  scorePill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  scorePillText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
  },
  retryText: {
    flex: 1,
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
  },
  actionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  secondaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  secondaryBtnText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
  },
  primaryBtn: {
    flex: 1,
  },
  skipLink: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 6,
  },
  skipLinkText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
  },
});
