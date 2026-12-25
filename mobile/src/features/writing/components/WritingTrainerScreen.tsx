import React from "react";
import { Pressable, ScrollView, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Volume2 } from "lucide-react-native";
import { EmptyStateView } from "../../../components/suryoye-ui/EmptyStateView";
import { ScreenTopBar } from "../../../components/suryoye-ui/ScreenTopBar";
import { triggerSelectionHaptic } from "../../../core/utils/hapticsUtils";
import { useSuryoyeTheme } from "../../../theme/colors";
import type { WritingTrainerHandle } from "../hooks/useWritingTrainer";
import type { WritingTarget } from "../model/writingTypes";
import { WritingActionBar } from "./WritingActionBar";
import { WritingCanvas } from "./WritingCanvas";
import { WritingFeedbackStrip } from "./WritingFeedbackStrip";
import { WritingStageStepper } from "./WritingStageStepper";

export interface WritingTrainerAudioAction {
  accessibilityLabel: string;
  onPress: () => void;
}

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

  if (!hasTarget || !target) {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]}>
        <EmptyStateView message={emptyMessageNl} onAction={onBack} />
      </SafeAreaView>
    );
  }

  const { ctrl } = trainer;

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: theme.background }]}
      edges={["top", "bottom"]}
    >
      <ScreenTopBar
        title={title}
        subtitle={subtitle}
        onBack={onBack}
        right={
          audio ? (
            <Pressable
              onPress={() => {
                triggerSelectionHaptic();
                audio.onPress();
              }}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={audio.accessibilityLabel}
              style={[
                styles.audioBtn,
                { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
              ]}
            >
              <Volume2 size={18} color={theme.primaryText} />
            </Pressable>
          ) : undefined
        }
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
  audioBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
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
