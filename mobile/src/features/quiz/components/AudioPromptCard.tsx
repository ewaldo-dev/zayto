import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Turtle } from "lucide-react-native";
import { AudioIconButton, PILL_ICON_SIZE, Pill, SurfaceCard } from "@suryoye-ui";
import { useSuryoyeTheme } from "../../../theme/colors";

interface AudioPromptCardProps {
  onPlayNormal: () => void;
  onPlaySlow?: () => void;
  examMode?: boolean;
  playsLeft?: number;
}

export const AudioPromptCard: React.FC<AudioPromptCardProps> = ({
  onPlayNormal,
  onPlaySlow,
  examMode = false,
  playsLeft,
}) => {
  const theme = useSuryoyeTheme();
  const hasLimit = examMode && playsLeft !== undefined;
  const disabled = hasLimit && playsLeft <= 0;

  return (
    <SurfaceCard tone="elevated" padding="lg" style={styles.stimulusCard}>
      <AudioIconButton
        size="hero"
        variant="solid"
        playingIcon="volume"
        disabled={disabled}
        onPress={onPlayNormal}
        accessibilityLabel="Speel audio af"
      />

      {examMode ? (
        <Text selectable={false} style={[styles.playsLeftText, { color: theme.textMuted }]}>
          {hasLimit
            ? playsLeft > 0
              ? `Nog ${playsLeft}x beluisteren`
              : "Maximum aantal keer afgespeeld"
            : "Tik om opnieuw te beluisteren"}
        </Text>
      ) : (
        onPlaySlow && (
          <View style={styles.slowPillWrap}>
            <Pill
              label="Langzaam (0.75x)"
              size="sm"
              tone="neutral"
              bordered
              onPress={onPlaySlow}
              accessibilityLabel="Langzaam afspelen (0.75x)"
              leadingIcon={<Turtle size={PILL_ICON_SIZE.sm} color={theme.textSecondary} />}
            />
          </View>
        )
      )}
    </SurfaceCard>
  );
};

const styles = StyleSheet.create({
  stimulusCard: {
    alignItems: "center",
    marginBottom: 18,
  },
  playsLeftText: {
    fontFamily: "NotoSans-Regular",
    fontSize: 12,
    marginTop: 12,
  },
  slowPillWrap: {
    marginTop: 14,
  },
});
