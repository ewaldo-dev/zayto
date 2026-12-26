import React from "react";
import { ScrollView, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AudioIconButton } from "../../../components/suryoye-ui/AudioIconButton";
import { EmptyStateView } from "../../../components/suryoye-ui/EmptyStateView";
import { ScreenTopBar } from "../../../components/suryoye-ui/ScreenTopBar";
import { useAudioPlaybackState } from "../../../engine/useAudioPlaybackState";
import { useSessionExitGuard } from "../../../hooks/useSessionExitGuard";
import { useSuryoyeTheme } from "../../../theme/colors";
import type { WritingTrainerHandle } from "../hooks/useWritingTrainer";
import type { WritingTarget } from "../model/writingTypes";
import { WritingActionBar } from "./WritingActionBar";
import { WritingCanvas } from "./WritingCanvas";
import { WritingFeedbackStrip } from "./WritingFeedbackStrip";
import { WritingStageStepper } from "./WritingStageStepper";

export interface WritingTrainerAudioAction {
  itemId: string;
  accessibilityLabel: string;
  onPress: () => void;
}

const TrainerAudioButton: React.FC<{ audio: WritingTrainerAudioAction }> = ({ audio }) => {
  const audioState = useAudioPlaybackState();
  const isPlaying = audioState.activeItemId === audio.itemId && audioState.status === "playing";
  const isLoading = audioState.activeItemId === audio.itemId && audioState.status === "loading";

  return (
    <AudioIconButton
      onPress={audio.onPress}
      playing={isPlaying}
      loading={isLoading}
      variant="elevated"
      size="lg"
      hitSlop={8}
      accessibilityLabel={isPlaying ? "Stop audio" : audio.accessibilityLabel}
    />
  );
};

export interface WritingTrainerScreenProps {
  hasTarget: boolean;
  emptyMessageNl: string;
  onBack: () => void;
  title: string;
  subtitle?: string;
  audio?: WritingTrainerAudioAction | null;
  promptSlot: React.ReactNode;
  trainer: WritingTrainerHandle;
  target: WritingTarget | null;
  bodyPaddingHorizontal?: number;
}

/**
 * Shared Serto writing trainer layout used by WordWritingScreen and LetterWritingScreen.
 * Renders the top navigation bar, domain prompt slot, 3-stage stepper, interactive
 * writing canvas (keyed by target.id), feedback strip, and bottom action bar.
 */
export const WritingTrainerScreen: React.FC<WritingTrainerScreenProps> = ({
  hasTarget,
  emptyMessageNl,
  onBack,
  title,
  subtitle,
  audio,
  promptSlot,
  trainer,
  target,
  bodyPaddingHorizontal = 14,
}) => {
  const theme = useSuryoyeTheme();
  const { ctrl } = trainer;
  const exitGuard = useSessionExitGuard({
    enabled:
      hasTarget &&
      target !== null &&
      !trainer.isPartCompleted &&
      (ctrl.completedStages.size > 0 || ctrl.hasInk),
    title: "Schrijfoefening stoppen?",
    message: "Je huidige schrijfstap is nog niet afgerond. Weet je zeker dat je wilt stoppen?",
    onConfirmExit: onBack,
  });

  if (!hasTarget || !target) {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]}>
        <EmptyStateView message={emptyMessageNl} onAction={onBack} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: theme.background }]}
      edges={["top", "bottom"]}
    >
      <ScreenTopBar
        title={title}
        subtitle={subtitle}
        onBack={exitGuard.requestExit}
        right={audio ? <TrainerAudioButton audio={audio} /> : undefined}
      />

      <ScrollView
        scrollEnabled={!trainer.isDrawing}
        contentContainerStyle={[styles.body, { paddingHorizontal: bodyPaddingHorizontal }]}
        bounces={false}
        showsVerticalScrollIndicator={false}
      >
        {promptSlot}

        <WritingStageStepper
          activeStage={ctrl.stage}
          completedStages={ctrl.completedStages}
          onSelectStage={trainer.handleSelectStage}
        />

        <WritingCanvas
          key={target.id}
          target={target}
          stage={ctrl.stage}
          userStrokes={ctrl.userStrokes}
          activeStroke={ctrl.activeStroke}
          isActiveOnGlyph={ctrl.isActiveOnGlyph}
          showComparisonOverlay={ctrl.evaluation !== null}
          missedDiacritics={ctrl.evaluation?.missedDiacritics}
          onStrokeStart={trainer.handleStrokeStart}
          onStrokeMove={ctrl.handleStrokeMove}
          onStrokeEnd={ctrl.handleStrokeEnd}
          onDrawingStateChange={trainer.setIsDrawing}
        />

        <WritingFeedbackStrip
          evaluation={ctrl.evaluation}
          hintTextNl={trainer.stageHintNl}
          earnedXp={trainer.earnedXp}
        />
      </ScrollView>

      <WritingActionBar
        hasInk={ctrl.hasInk}
        primaryLabel={trainer.primaryLabel}
        primaryDisabled={!ctrl.hasInk && !ctrl.canAdvance && !trainer.isPartCompleted}
        primaryTone={ctrl.canAdvance || trainer.isPartCompleted ? "success" : "primary"}
        onReset={ctrl.resetCanvas}
        onPrimaryPress={trainer.handlePrimaryPress}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  body: {
    paddingTop: 12,
    paddingBottom: 16,
    gap: 12,
    width: "100%",
    maxWidth: 660,
    alignSelf: "center",
  },
});
