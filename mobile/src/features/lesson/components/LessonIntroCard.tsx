import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { BoundAudioIconButton } from "../../../components/audio/BoundAudioIconButton";
import { useSuryoyeTheme } from "../../../theme/colors";
import { WordRow } from "../../../db/schema";
import { DualScriptText } from "../../../components/typography/DualScriptText";
import { useAppStore } from "../../../store/useAppStore";

interface LessonIntroCardProps {
  word: WordRow;
  showLatin: boolean;
  onPlayAudio: (rate: number) => void;
}

export const LessonIntroCard: React.FC<LessonIntroCardProps> = ({
  word,
  showLatin,
  onPlayAudio,
}) => {
  const theme = useSuryoyeTheme();
  const scriptMode = useAppStore((s) => s.scriptMode);
  const isDualStaged = scriptMode === "dual" && !showLatin;

  return (
    <View
      style={[
        styles.introCard,
        { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
      ]}
    >
      {isDualStaged ? (
        <View style={styles.stagedScriptWrap}>
          <DualScriptText
            serto={word.suraytSerto}
            latin={word.suraytLat}
            forceMode="serto_only"
            variant="hero"
            bold
            align="center"
          />
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={styles.hiddenLatinPlaceholder}
          >
            <DualScriptText
              serto=""
              latin={word.suraytLat}
              forceMode="latin_only"
              variant="hero"
              align="center"
            />
          </View>
        </View>
      ) : (
        <DualScriptText
          serto={word.suraytSerto}
          latin={word.suraytLat}
          forceMode={scriptMode}
          variant="hero"
          bold
          align="center"
        />
      )}

      <View style={[styles.divider, { backgroundColor: theme.border }]} />

      <Text style={[styles.introTranslation, { color: theme.textPrimary }]}>
        {word.translationNl}
      </Text>

      {word.pluralLat && (
        <Text style={[styles.pluralHint, { color: theme.textMuted }]}>
          Meervoud: {word.pluralLat}
        </Text>
      )}

      <View style={styles.audioControlsRow}>
        <Pressable
          onPress={() => onPlayAudio(0.75)}
          accessibilityRole="button"
          accessibilityLabel="Langzaam afspelen"
          style={({ pressed }) => [
            styles.audioCircleSecondary,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
              opacity: pressed ? 0.82 : 1,
            },
          ]}
        >
          <Text style={[styles.slowRateLabel, { color: theme.textSecondary }]}>0.75x</Text>
        </Pressable>

        <BoundAudioIconButton
          itemId={word.id}
          size="hero"
          variant="solid"
          playingIcon="volume"
          onPress={() => onPlayAudio(1.0)}
          accessibilityLabel="Beluister uitspraak"
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  introCard: {
    borderRadius: 24,
    borderWidth: 1,
    paddingVertical: 32,
    paddingHorizontal: 22,
    alignItems: "center",
  },
  stagedScriptWrap: {
    alignItems: "center",
  },
  hiddenLatinPlaceholder: {
    opacity: 0,
  },
  divider: { width: "45%", height: 1, marginVertical: 20 },
  introTranslation: {
    width: "100%",
    fontFamily: "NotoSans-Bold",
    fontSize: 23,
    lineHeight: 32,
    textAlign: "center",
    includeFontPadding: true,
  },
  pluralHint: { fontFamily: "NotoSans-Regular", fontSize: 13, marginTop: 6 },
  audioControlsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 18,
    marginTop: 28,
  },
  audioCircleSecondary: {
    width: 46,
    height: 46,
    borderRadius: 23,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  slowRateLabel: { fontFamily: "NotoSans-Bold", fontSize: 11 },
});
