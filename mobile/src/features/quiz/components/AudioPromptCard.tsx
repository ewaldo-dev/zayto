import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Turtle } from "lucide-react-native";
import { AudioIconButton } from "@suryoye-ui";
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
    <View
      style={[
        styles.stimulusCard,
        { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
      ]}
    >
      <AudioIconButton
        size="hero"
        variant="solid"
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
          <Pressable
            onPress={onPlaySlow}
            style={[
              styles.slowPillSmall,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <Turtle size={15} color={theme.textSecondary} />
            <Text style={[styles.audioSlowText, { color: theme.textSecondary }]}>
              Langzaam (0.75x)
            </Text>
          </Pressable>
        )
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  stimulusCard: {
    borderRadius: 20,
    borderWidth: 1,
    paddingVertical: 26,
    paddingHorizontal: 20,
    alignItems: "center",
    marginBottom: 18,
  },
  playsLeftText: {
    fontFamily: "NotoSans-Regular",
    fontSize: 12,
    marginTop: 12,
  },
  slowPillSmall: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    marginTop: 14,
  },
  audioSlowText: {
    fontFamily: "NotoSans-Bold",
    fontSize: 13,
  },
});
