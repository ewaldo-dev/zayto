import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { useAnswerFeedback } from "../../hooks/useAnswerFeedback";
import type { ShadowPrompt } from "../../features/quiz/model/shadowPrompt";
import { useSuryoyeTheme } from "../../theme/colors";
import { SURAYT_FONTS } from "../../theme/typography";
import { ShadowRecorderControl } from "./ShadowRecorderControl";

export interface SpeakingStudioDrawerProps {
  prompt: ShadowPrompt;
  promptLabelNl: string;
  contrastTipNl?: string | null;
  kinestheticCheckNl?: string | null;
  onComplete: () => void;
  /** When given, the learner judges the attempt ("Zeker" or "Bewaar") instead of just closing. */
  onNeedsPractice?: () => void;
}

/**
 * Body of an expandable A/B pronunciation studio, without its own card or saved state.
 * Unmount it to collapse: that stops a running recording or playback and deletes temp files.
 */
export const SpeakingStudioDrawer: React.FC<SpeakingStudioDrawerProps> = ({
  prompt,
  promptLabelNl,
  contrastTipNl = null,
  kinestheticCheckNl = null,
  onComplete,
  onNeedsPractice,
}) => {
  const theme = useSuryoyeTheme();
  const { completed } = useAnswerFeedback();

  const handleComplete = () => {
    completed();
    onComplete();
  };
  const handleNeedsPractice = () => {
    completed();
    onNeedsPractice?.();
  };

  return (
    <View style={styles.container}>
      <Text style={[styles.promptLabel, { color: theme.textPrimary }]}>{promptLabelNl}</Text>
      {contrastTipNl ? (
        <Text style={[styles.contrastTip, { color: theme.textSecondary }]}>{contrastTipNl}</Text>
      ) : null}

      <ShadowRecorderControl
        key={prompt.id}
        prompt={prompt}
        autoPlayNative={false}
        showSlowOption
        showPrePermissionCard
        kinestheticCheckNl={kinestheticCheckNl}
        doneLabelNl={onNeedsPractice ? "Zeker" : "Klaar"}
        needsPracticeLabelNl="Bewaar"
        onNeedsPractice={onNeedsPractice && handleNeedsPractice}
        onComplete={handleComplete}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { gap: 10 },
  promptLabel: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 14,
    textAlign: "center",
  },
  contrastTip: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    lineHeight: 17,
    textAlign: "center",
  },
});
