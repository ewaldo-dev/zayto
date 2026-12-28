import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Pill, SurfaceCard } from "@suryoye-ui";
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

      <View style={styles.audioControlsRow}>
        <Pill
          label="0.75x"
          size="sm"
          tone="neutral"
          bordered
          accessibilityLabel="Langzaam afspelen"
          onPress={() => onPlayAudio(0.75)}
        />

        <BoundAudioIconButton
          itemId={word.id}
          size="hero"
          variant="solid"
          playingIcon="volume"
          onPress={() => onPlayAudio(1.0)}
          accessibilityLabel="Beluister uitspraak"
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
});
