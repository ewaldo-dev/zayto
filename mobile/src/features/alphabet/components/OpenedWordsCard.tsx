import React, { useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import { SurfaceCard } from "@suryoye-ui";
import { BoundAudioIconButton } from "../../../components/audio/BoundAudioIconButton";
import type { WordRow } from "../../../db/schema";
import { suraytAudio } from "../../../engine/audio";
import { hasPlayableAudio } from "../../../engine/audioSequenceModel";
import { useSuryoyeTheme } from "../../../theme/colors";
import {
  cleanSertoDisplay,
  getLatinTextStyle,
  getSertoTextStyle,
  padSertoText,
  SURAYT_FONTS,
} from "../../../theme/typography";
import type { ScriptIntroCard } from "../engine/scriptCurriculum";
import type { OpenedWords } from "../model/openedWordsModel";

const REVEAL_DELAY_MS = 700;
const REVEAL_STAGGER_MS = 250;
const REVEAL_DURATION_MS = 450;

const OpenedWordRow: React.FC<{ word: WordRow; index: number }> = ({ word, index }) => {
  const theme = useSuryoyeTheme();
  const reduceMotion = Boolean(useReducedMotion());
  const revealed = useSharedValue(reduceMotion ? 1 : 0);

  useEffect(() => {
    if (reduceMotion) return;
    revealed.value = withDelay(
      REVEAL_DELAY_MS + index * REVEAL_STAGGER_MS,
      withTiming(1, { duration: REVEAL_DURATION_MS })
    );
  }, [index, reduceMotion, revealed]);

  const sertoMotion = useAnimatedStyle(() => ({ opacity: revealed.value }));
  const latinMotion = useAnimatedStyle(() => ({ opacity: 1 - revealed.value }));

  return (
    <View style={styles.row}>
      <View style={styles.rowText}>
        <View style={styles.wordSlot}>
          <Animated.Text
            style={[
              getSertoTextStyle("xl"),
              styles.serto,
              { color: theme.textPrimary },
              sertoMotion,
            ]}
          >
            {padSertoText(cleanSertoDisplay(word.suraytSerto))}
          </Animated.Text>
          {!reduceMotion && (
            <Animated.View
              style={[styles.latinCover, latinMotion]}
              pointerEvents="none"
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
            >
              <Text style={[getLatinTextStyle("xl", true), { color: theme.textPrimary }]}>
                {word.suraytLat}
              </Text>
            </Animated.View>
          )}
        </View>
        <Text style={[styles.meaning, { color: theme.textSecondary }]}>
          {`${word.suraytLat}, ${word.translationNl}`}
        </Text>
      </View>
      {hasPlayableAudio(word) && (
        <BoundAudioIconButton
          itemId={word.id}
          size="xl"
          accessibilityLabel={`Luister naar ${word.suraytLat}`}
          onPress={() => suraytAudio.playPronunciation(word.id, word.audioUrl, 1, word.audioAltUrl)}
        />
      )}
    </View>
  );
};

/** The words that a letter round opened. They turn from Latin into Serto once. */
export const OpenedWordsCard: React.FC<{ opened: OpenedWords }> = ({ opened }) => {
  const theme = useSuryoyeTheme();
  const { shown, otherCount } = opened;
  return (
    <SurfaceCard tone="elevated" padding="md">
      <View style={styles.list}>
        {shown.map((word, index) => (
          <OpenedWordRow key={word.id} word={word} index={index} />
        ))}
        {otherCount > 0 && (
          <Text style={[styles.more, { color: theme.textSecondary }]}>
            {otherCount === 1 ? "en 1 ander woord" : `en ${otherCount} andere woorden`}
          </Text>
        )}
      </View>
    </SurfaceCard>
  );
};

export type RoundSign = Pick<ScriptIntroCard, "id" | "sertoMain" | "soundDisplay">;

/** The signs of the round, for when they open no word yet. */
export const RoundSignsCard: React.FC<{ signs: readonly RoundSign[] }> = ({ signs }) => {
  const theme = useSuryoyeTheme();
  return (
    <SurfaceCard tone="elevated" padding="md">
      <View style={styles.signs}>
        {signs.map((sign) => (
          <View key={sign.id} style={styles.sign}>
            <Text style={[getSertoTextStyle("xl"), { color: theme.textPrimary }]}>
              {padSertoText(sign.sertoMain)}
            </Text>
            <Text style={[styles.meaning, { color: theme.textSecondary }]}>
              {sign.soundDisplay}
            </Text>
          </View>
        ))}
      </View>
    </SurfaceCard>
  );
};

const styles = StyleSheet.create({
  list: { gap: 12 },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  rowText: { flex: 1, minWidth: 0 },
  wordSlot: { justifyContent: "center" },
  serto: { textAlign: "left", alignSelf: "flex-start" },
  latinCover: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    justifyContent: "center",
  },
  meaning: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 15, lineHeight: 21 },
  more: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 14, lineHeight: 20 },
  signs: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 20 },
  sign: { minWidth: 56, alignItems: "center" },
});
