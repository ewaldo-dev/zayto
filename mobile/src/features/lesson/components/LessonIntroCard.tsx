import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { SurfaceCard } from "@suryoye-ui";
import { BoundAudioPlaybackControls } from "../../../components/audio/AudioPlaybackControls";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";
import { WordRow } from "../../../db/schema";
import { DualScriptText } from "../../../components/typography/DualScriptText";
import { useAppStore } from "../../../store/useAppStore";
import type { AudioPlaybackRate } from "../../../engine/useAudioPlaybackState";

interface LessonIntroCardProps {
  word: WordRow;
  showLatin: boolean;
  latinOnly?: boolean;
  onPlayAudio: (rate: AudioPlaybackRate) => void;
}

export const LessonIntroCard: React.FC<LessonIntroCardProps> = ({
  word,
  showLatin,
  latinOnly = false,
  onPlayAudio,
}) => {
  const theme = useSuryoyeTheme();
  const preference = useAppStore((s) => s.scriptMode);
  const scriptMode = latinOnly ? "latin_only" : preference;
  const isDualStaged = scriptMode === "dual" && !showLatin;

  return (
    <SurfaceCard tone="elevated" padding="lg" style={styles.introCard}>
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

      <View style={styles.audioControls}>
        <BoundAudioPlaybackControls
          itemId={word.id}
          size="hero"
          onPlay={() => onPlayAudio(1.0)}
          onPlaySlow={() => onPlayAudio(0.75)}
        />
      </View>
    </SurfaceCard>
  );
};

const styles = StyleSheet.create({
  introCard: {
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
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 23,
    lineHeight: 32,
    textAlign: "center",
    includeFontPadding: true,
  },
  pluralHint: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 13, marginTop: 6 },
  audioControls: {
    marginTop: 28,
  },
});
