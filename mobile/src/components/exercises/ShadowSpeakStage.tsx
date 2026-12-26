import React, { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Check, Mic, VolumeX } from "lucide-react-native";
import { SpeakingCompletionOutcome } from "../../engine/speakingEngine";
import { ShadowPrompt } from "../../features/quiz/model/shadowPrompt";
import { useSuryoyeTheme } from "../../theme/colors";
import { SURAYT_FONTS } from "../../theme/typography";
import { SuryoyeButton } from "../suryoye-ui/SuryoyeButton";
import { ShadowHeaderContext, ShadowRecorderControl } from "./ShadowRecorderControl";
import { SilentCheckOptionItem, SilentCheckOptions } from "./SilentCheckOptions";

export interface ShadowSpeakStageSilentCheck {
  questionNl: string;
  options: readonly SilentCheckOptionItem[];
}

export interface ShadowSpeakStageQuietContext {
  hasSilentCheck: boolean;
  isCheckAnswered: boolean;
}

export interface ShadowSpeakStageProps {
  prompt: ShadowPrompt;
  silentMode: boolean;
  silentCheck?: ShadowSpeakStageSilentCheck;
  spokenCountThisRun?: number;
  momentumUnitSingularNl: string;
  momentumUnitPluralNl: string;
  kickerLabelNl?: string;
  kickerDividerTestID?: string;
  kinestheticCheckNl?: string | null;
  renderStimulusHeader: (ctx: ShadowHeaderContext) => React.ReactNode;
  renderQuietHeader: (ctx: ShadowSpeakStageQuietContext) => React.ReactNode;
  quietFallbackBody?: React.ReactNode;
  onComplete: (outcome: SpeakingCompletionOutcome) => void;
  onMuteSpeakingSession?: () => void;
  onUnmuteSpeakingSession?: () => void;
}

/**
 * Shared speaking/shadowing stage shell owning the reversible silent-mode state
 * machine, prompt-change resets, momentum header, quiet fallback card, and
 * ShadowRecorderControl wiring.
 */
export const ShadowSpeakStage: React.FC<ShadowSpeakStageProps> = ({
  prompt,
  silentMode,
  silentCheck,
  spokenCountThisRun = 0,
  momentumUnitSingularNl,
  momentumUnitPluralNl,
  kickerLabelNl,
  kickerDividerTestID,
  kinestheticCheckNl = null,
  renderStimulusHeader,
  renderQuietHeader,
  quietFallbackBody,
  onComplete,
  onMuteSpeakingSession,
  onUnmuteSpeakingSession,
}) => {
  const theme = useSuryoyeTheme();
  const [trackedPromptId, setTrackedPromptId] = useState(prompt.id);
  const [prevSilentMode, setPrevSilentMode] = useState(silentMode);
  const [localMuted, setLocalMuted] = useState(false);
  const [selectedCheckId, setSelectedCheckId] = useState<string | null>(null);

  if (trackedPromptId !== prompt.id) {
    setTrackedPromptId(prompt.id);
    setLocalMuted(false);
    setSelectedCheckId(null);
  }

  if (prevSilentMode !== silentMode) {
    setPrevSilentMode(silentMode);
    if (!silentMode) {
      if (localMuted) {
        setLocalMuted(false);
      }
      if (selectedCheckId !== null) {
        setSelectedCheckId(null);
      }
    }
  }

  const quietFallback = silentMode || localMuted;
  const hasSilentCheck = Boolean(silentCheck && silentCheck.options.length >= 2);
  const isCheckAnswered = selectedCheckId !== null;
  const isSaveDisabled = hasSilentCheck && !isCheckAnswered;
  const canReturnToSpeaking = localMuted || Boolean(onUnmuteSpeakingSession);
  const momentumLabel = `${spokenCountThisRun} ${
    spokenCountThisRun === 1 ? momentumUnitSingularNl : momentumUnitPluralNl
  } hardop`;

  const handleCantSpeakNow = () => {
    setLocalMuted(true);
    setSelectedCheckId(null);
    onMuteSpeakingSession?.();
  };

  const handleCanSpeakAgain = () => {
    setLocalMuted(false);
    setSelectedCheckId(null);
    onUnmuteSpeakingSession?.();
  };

  return (
    <View style={styles.stage}>
      {kickerLabelNl ? (
        <View style={styles.kickerRow}>
          <Text style={[styles.kicker, { color: theme.primaryText }]}>{kickerLabelNl}</Text>
          {spokenCountThisRun > 0 && (
            <>
              <View
                testID={kickerDividerTestID}
                accessibilityElementsHidden
                importantForAccessibility="no"
                style={[styles.kickerDivider, { backgroundColor: theme.border }]}
              />
              <Text style={[styles.momentumText, { color: theme.textSecondary }]}>
                {momentumLabel}
              </Text>
            </>
          )}
        </View>
      ) : spokenCountThisRun > 0 ? (
        <Text style={[styles.momentumText, { color: theme.textSecondary }]}>{momentumLabel}</Text>
      ) : null}

      {quietFallback ? (
        <View
          style={[
            styles.quietCard,
            { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
          ]}
        >
          <View style={styles.quietHeaderRow}>
            <View style={styles.quietHeaderSlot}>
              {renderQuietHeader({ hasSilentCheck, isCheckAnswered })}
            </View>
            <VolumeX size={18} color={theme.textMuted} />
          </View>

          {hasSilentCheck && silentCheck ? (
            <SilentCheckOptions
              questionNl={silentCheck.questionNl}
              options={silentCheck.options}
              selectedId={selectedCheckId}
              onSelect={setSelectedCheckId}
            />
          ) : (
            quietFallbackBody
          )}

          <Text style={[styles.deferredNote, { color: theme.textMuted }]}>
            Bewaard voor later om hardop te proberen (0 spreek-XP)
          </Text>

          <SuryoyeButton
            label="Bewaar voor later"
            variant="primary"
            haptic="selection"
            disabled={isSaveDisabled}
            onPress={() => onComplete("deferred")}
            icon={
              <Check
                size={17}
                color={isSaveDisabled ? theme.disabledText : theme.onPrimary}
                strokeWidth={2.8}
              />
            }
            labelStyle={styles.quietActionLabel}
          />

          {canReturnToSpeaking && (
            <SuryoyeButton
              label="Ik kan weer spreken"
              variant="secondary"
              haptic="selection"
              accessibilityLabel="Ik kan weer spreken, oefen hardop"
              onPress={handleCanSpeakAgain}
              icon={<Mic size={15} color={theme.primaryText} />}
              labelStyle={[styles.quietActionLabel, { color: theme.primaryText }]}
            />
          )}
        </View>
      ) : (
        <ShadowRecorderControl
          key={prompt.id}
          prompt={prompt}
          autoPlayNative
          showSlowOption
          showPrePermissionCard
          kinestheticCheckNl={kinestheticCheckNl}
          doneLabelNl="Klinkt goed"
          needsPracticeLabelNl="Bewaar voor later"
          cantSpeakLabelNl="Kan nu niet spreken"
          renderHeader={renderStimulusHeader}
          onNeedsPractice={() => onComplete("needs_practice")}
          onComplete={() => onComplete("confident")}
          onCantSpeakNow={handleCantSpeakNow}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  stage: {
    width: "100%",
    alignItems: "center",
    gap: 12,
    paddingVertical: 6,
  },
  kickerRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  kicker: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 11, letterSpacing: 1.1 },
  kickerDivider: { width: 1, height: 12 },
  momentumText: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 12 },
  quietCard: {
    width: "100%",
    borderRadius: 18,
    borderWidth: 1,
    padding: 18,
    gap: 12,
  },
  quietHeaderRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
  },
  quietHeaderSlot: {
    flex: 1,
    minWidth: 0,
  },
  deferredNote: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    textAlign: "center",
  },
  quietActionLabel: { fontSize: 14 },
});
