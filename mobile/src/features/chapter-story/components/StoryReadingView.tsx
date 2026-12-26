import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { ArrowRight, Eye, EyeOff, Pause, Play, RotateCcw } from "lucide-react-native";
import { triggerSelectionHaptic } from "../../../core/utils/hapticsUtils";
import type { ReadingScriptMode } from "../../../core/db/repositories";
import { useSuryoyeTheme } from "../../../theme/colors";
import { centeredContentStyle } from "../../../theme/layout";
import { SURAYT_FONTS } from "../../../theme/typography";
import type { useChapterStoryController } from "../hooks/useChapterStoryController";
import {
  canShowModalSentenceNl,
  canToggleSentenceNl,
  resolveSentenceNlVisibility,
} from "../model/chapterStoryModel";
import { StorySentenceCard } from "./StorySentenceCard";

const SCRIPT_OPTIONS: readonly { mode: ReadingScriptMode; label: string }[] = [
  { mode: "both", label: "Beide" },
  { mode: "serto", label: "Serto" },
  { mode: "latin", label: "Latijn" },
];

type StoryController = ReturnType<typeof useChapterStoryController>;

interface StoryReadingViewProps {
  ctrl: StoryController;
  scrollRef: React.RefObject<React.ComponentRef<typeof ScrollView> | null>;
  bottomInset: number;
  onExitToPath: () => void;
}

/**
 * Synchronized listening and reading phase of Chapter Story Mode:
 * script controls bar, tappable sentence cards, and bottom playback/navigation dock.
 */
export const StoryReadingView: React.FC<StoryReadingViewProps> = ({
  ctrl,
  scrollRef,
  bottomInset,
  onExitToPath,
}) => {
  const theme = useSuryoyeTheme();
  const isSentenceNlToggleAllowed = canToggleSentenceNl(ctrl.readingMode);
  const canUseModalSentenceNl = canShowModalSentenceNl(ctrl.readingMode);
  const isSequencePaused = !ctrl.isAutoPlaying && ctrl.pausedSentenceIdx !== null;

  return (
    <View style={styles.mainWrap}>
      <View style={[styles.controlsBar, { borderBottomColor: theme.border }]}>
        <View style={styles.controlsInner}>
          <View style={styles.scriptGroup}>
            {SCRIPT_OPTIONS.map((opt) => {
              const active = ctrl.scriptMode === opt.mode;
              return (
                <Pressable
                  key={opt.mode}
                  onPress={() => {
                    triggerSelectionHaptic();
                    ctrl.handleChangeScriptMode(opt.mode);
                  }}
                  style={[
                    styles.scriptChip,
                    {
                      backgroundColor: active ? theme.primary : theme.surfaceElevated,
                      borderColor: active ? theme.primary : theme.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.scriptChipText,
                      { color: active ? theme.onPrimary : theme.textSecondary },
                    ]}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {ctrl.readingMode === "post_completion_review" && (
            <Pressable
              onPress={() => {
                triggerSelectionHaptic();
                ctrl.handleToggleAllPostReviewNl();
              }}
              accessibilityRole="button"
              accessibilityLabel={
                ctrl.allPostReviewNlOpen
                  ? "Verberg alle Nederlandse vertalingen"
                  : "Toon alle Nederlandse vertalingen"
              }
              style={[
                styles.nlAllBtn,
                {
                  backgroundColor: ctrl.allPostReviewNlOpen
                    ? theme.primarySoft
                    : theme.surfaceElevated,
                  borderColor: ctrl.allPostReviewNlOpen ? theme.primary : theme.border,
                },
              ]}
            >
              {ctrl.allPostReviewNlOpen ? (
                <EyeOff size={13} color={theme.primaryText} />
              ) : (
                <Eye size={13} color={theme.textSecondary} />
              )}
              <Text
                style={[
                  styles.nlAllText,
                  {
                    color: ctrl.allPostReviewNlOpen ? theme.primaryText : theme.textSecondary,
                  },
                ]}
              >
                {ctrl.allPostReviewNlOpen ? "Verberg alle NL" : "Toon alle NL"}
              </Text>
            </Pressable>
          )}
        </View>
      </View>

      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {ctrl.readingMode === "question_review" && (
          <View
            style={[
              styles.reviewBanner,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <Text style={[styles.reviewBannerText, { color: theme.textSecondary }]}>
              Zoek het antwoord in de Surayt-tekst. Tik op een woord voor de betekenis.
            </Text>
          </View>
        )}

        {ctrl.sentenceModels.map((model, idx) => {
          const audioId = `story_sent_${model.sentence.id}`;
          const isPlayingThis =
            ctrl.playbackSnapshot.activeItemId === audioId &&
            ctrl.playbackSnapshot.status === "playing";
          const isLoadingThis =
            ctrl.playbackSnapshot.activeItemId === audioId &&
            ctrl.playbackSnapshot.status === "loading";
          const isSentenceNlVisible = resolveSentenceNlVisibility(
            ctrl.readingMode,
            model.sentence.id,
            ctrl.showAllPostReviewNl,
            ctrl.openPostReviewIds
          );
          const isPausedThis = !isPlayingThis && !isLoadingThis && ctrl.pausedSentenceIdx === idx;

          return (
            <StorySentenceCard
              key={model.sentence.id}
              index={idx}
              model={model}
              scriptMode={ctrl.scriptMode}
              isPlayingAudio={isPlayingThis}
              isPausedAudio={isPausedThis}
              isLoadingAudio={isLoadingThis}
              isSentenceNlVisible={isSentenceNlVisible}
              canToggleNl={isSentenceNlToggleAllowed}
              canOpenSentenceHelp={canUseModalSentenceNl}
              onLayoutY={ctrl.registerSentenceCardY}
              onPressPlay={ctrl.handleToggleSingleSentence}
              onToggleNl={ctrl.handleToggleSentenceNl}
              onPressWordGloss={ctrl.openGlossModal}
            />
          );
        })}
      </ScrollView>

      <View
        style={[
          styles.bottomDock,
          {
            backgroundColor: theme.surfaceElevated,
            borderTopColor: theme.border,
            paddingBottom: Math.max(bottomInset + 10, 14),
          },
        ]}
      >
        <View style={styles.bottomDockStack}>
          <View style={styles.bottomDockInner}>
            <Pressable
              onPress={() => {
                triggerSelectionHaptic();
                ctrl.handleTogglePlaybackRate();
              }}
              style={[
                styles.rateBtn,
                {
                  backgroundColor: ctrl.playbackRate === 0.75 ? theme.primarySoft : theme.surface,
                  borderColor: ctrl.playbackRate === 0.75 ? theme.primary : theme.border,
                },
              ]}
              accessibilityRole="button"
              accessibilityLabel="Wissel afspeelsnelheid"
            >
              <Text
                style={[
                  styles.rateText,
                  {
                    color: ctrl.playbackRate === 0.75 ? theme.primaryText : theme.textSecondary,
                  },
                ]}
              >
                {ctrl.playbackRate === 0.75 ? "0.75x" : "1.0x"}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => {
                triggerSelectionHaptic();
                ctrl.handleToggleAutoPlay();
              }}
              style={[
                styles.playAllBtn,
                {
                  backgroundColor:
                    ctrl.isAutoPlaying || isSequencePaused ? theme.primarySoft : theme.surface,
                  borderColor:
                    ctrl.isAutoPlaying || isSequencePaused ? theme.primary : theme.border,
                },
              ]}
              accessibilityRole="button"
              accessibilityLabel={
                ctrl.isAutoPlaying
                  ? "Pauzeer verhaal"
                  : isSequencePaused
                    ? "Hervat verhaal"
                    : "Speel alles af"
              }
            >
              {ctrl.isAutoPlaying ? (
                <Pause size={15} color={theme.primaryText} />
              ) : (
                <Play size={15} color={theme.primaryText} />
              )}
              <Text numberOfLines={1} style={[styles.playAllText, { color: theme.primaryText }]}>
                {ctrl.isAutoPlaying ? "Pauzeer" : isSequencePaused ? "Hervat" : "Speel alles"}
              </Text>
            </Pressable>

            {ctrl.readingMode === "reading" && (
              <Pressable
                onPress={ctrl.goToQuestions}
                style={({ pressed }) => [
                  styles.nextStepBtn,
                  { backgroundColor: theme.primary, opacity: pressed ? 0.88 : 1 },
                ]}
                accessibilityRole="button"
                accessibilityLabel="Naar begripsvragen"
              >
                <Text style={[styles.nextStepText, { color: theme.onPrimary }]}>Vragen</Text>
                <ArrowRight size={16} color={theme.onPrimary} />
              </Pressable>
            )}

            {ctrl.readingMode === "post_completion_review" && (
              <Pressable
                onPress={ctrl.handleRestartStory}
                style={({ pressed }) => [
                  styles.restartCompactBtn,
                  {
                    backgroundColor: theme.surface,
                    borderColor: theme.border,
                    opacity: pressed ? 0.8 : 1,
                  },
                ]}
                accessibilityRole="button"
                accessibilityLabel="Verhaal opnieuw oefenen"
              >
                <RotateCcw size={14} color={theme.textSecondary} />
                <Text
                  numberOfLines={1}
                  style={[styles.restartCompactText, { color: theme.textSecondary }]}
                >
                  Opnieuw
                </Text>
              </Pressable>
            )}
          </View>

          {ctrl.readingMode === "question_review" && (
            <Pressable
              onPress={ctrl.goToQuestions}
              style={({ pressed }) => [
                styles.fullWidthCta,
                { backgroundColor: theme.primary, opacity: pressed ? 0.88 : 1 },
              ]}
              accessibilityRole="button"
              accessibilityLabel="Terug naar vragen"
            >
              <Text style={[styles.nextStepText, { color: theme.onPrimary }]}>
                Terug naar vragen
              </Text>
              <ArrowRight size={16} color={theme.onPrimary} />
            </Pressable>
          )}

          {ctrl.readingMode === "post_completion_review" && (
            <Pressable
              onPress={onExitToPath}
              style={({ pressed }) => [
                styles.fullWidthCta,
                { backgroundColor: theme.primary, opacity: pressed ? 0.88 : 1 },
              ]}
              accessibilityRole="button"
              accessibilityLabel="Terug naar leerpad"
            >
              <Text style={[styles.nextStepText, { color: theme.onPrimary }]}>
                Terug naar leerpad
              </Text>
              <ArrowRight size={16} color={theme.onPrimary} />
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  mainWrap: { flex: 1, ...centeredContentStyle, width: "100%" },
  controlsBar: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  controlsInner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  scriptGroup: { flexDirection: "row", alignItems: "center", gap: 6 },
  scriptChip: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  scriptChipText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 12 },
  nlAllBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  nlAllText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 12 },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 24,
    gap: 12,
  },
  reviewBanner: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  reviewBannerText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
    lineHeight: 19,
  },
  bottomDock: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    paddingTop: 10,
  },
  bottomDockStack: { gap: 8 },
  bottomDockInner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  rateBtn: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 11,
    paddingVertical: 11,
    flexShrink: 0,
  },
  rateText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 12.5 },
  playAllBtn: {
    flex: 1,
    flexShrink: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 11,
    paddingHorizontal: 10,
  },
  playAllText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 13.5 },
  restartCompactBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 11,
    paddingHorizontal: 11,
    flexShrink: 0,
  },
  restartCompactText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 12.5 },
  nextStepBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: 12,
    paddingVertical: 11,
    paddingHorizontal: 16,
    flexShrink: 0,
  },
  fullWidthCta: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: 12,
    paddingVertical: 13,
    paddingHorizontal: 16,
  },
  nextStepText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 13.5 },
});
