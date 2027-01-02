import React, { useEffect, useState } from "react";
import { StyleSheet, View, type TextStyle } from "react-native";
import Animated, {
  Easing,
  FadeIn,
  FadeInLeft,
  FadeInRight,
  FadeOut,
  LinearTransition,
  useReducedMotion,
} from "react-native-reanimated";
import { useSuryoyeTheme } from "../../../theme/colors";
import {
  getLatinTextStyle,
  getSertoTextStyle,
  padSertoText,
  type TypographyVariant,
} from "../../../theme/typography";
import { LETTER_JOIN_DELAY_MS, WORD_FADE_MS } from "../model/paradigmGrammarBeatData";
import type { GrammarLetter } from "../model/paradigmGrammarBeats";

const MOVE = LinearTransition.duration(450).easing(Easing.inOut(Easing.cubic));
const LATIN_ENTER = FadeInRight.duration(350).delay(200);
const SERTO_ENTER = FadeInLeft.duration(350).delay(200);
const CHANGE_ENTER = FadeIn.duration(350).delay(200);
const EXIT = FadeOut.duration(200);
const WORD_FADE = FadeIn.duration(WORD_FADE_MS);

/** The word must fit one line at 320dp, so large system fonts stop growing here. */
const MAX_FONT_SCALE = 1.15;

interface GrammarLetterRowProps {
  script: "serto" | "latin";
  letters: readonly GrammarLetter[];
  /** The whole word; Serto fades into it because loose letters can show seams. */
  word: string;
  /** Letter count of the longest word in the lesson, so the size stays equal between steps. */
  maxLetters: number;
}

function resolveVariant(script: "serto" | "latin", maxLetters: number): TypographyVariant {
  if (script === "serto") {
    if (maxLetters <= 4) return "hero";
    if (maxLetters <= 6) return "2xl";
    return maxLetters <= 8 ? "xl" : "lg";
  }
  if (maxLetters <= 8) return "hero";
  return maxLetters <= 10 ? "2xl" : "xl";
}

/** One line of letters that slide, appear and fade when the word changes form. */
export const GrammarLetterRow: React.FC<GrammarLetterRowProps> = ({
  script,
  letters,
  word,
  maxLetters,
}) => {
  const theme = useSuryoyeTheme();
  const reducedMotion = useReducedMotion();
  const isSerto = script === "serto";
  const [joinedWord, setJoinedWord] = useState<string | null>(null);

  useEffect(() => {
    if (!isSerto || reducedMotion) return undefined;
    const timer = setTimeout(() => setJoinedWord(word), LETTER_JOIN_DELAY_MS);
    return () => {
      clearTimeout(timer);
      setJoinedWord(null);
    };
  }, [isSerto, reducedMotion, word]);

  const isJoined = isSerto && (reducedMotion || joinedWord === word);
  const variant = resolveVariant(script, maxLetters);
  const textStyle: TextStyle = isSerto
    ? { ...getSertoTextStyle(variant), paddingHorizontal: 0 }
    : getLatinTextStyle(variant, true);
  const inkByRole = {
    base: theme.textPrimary,
    changed: theme.goldText,
    ending: theme.primaryText,
  };

  return (
    <View style={styles.frame}>
      <View style={[styles.letters, isSerto && styles.rightToLeft, isJoined && styles.hidden]}>
        {letters.map((letter) => (
          <Animated.Text
            key={letter.role === "changed" ? `${letter.key}_${letter.text}` : letter.key}
            layout={MOVE}
            entering={
              letter.role === "ending" ? (isSerto ? SERTO_ENTER : LATIN_ENTER) : CHANGE_ENTER
            }
            exiting={EXIT}
            maxFontSizeMultiplier={MAX_FONT_SCALE}
            style={[textStyle, { color: inkByRole[letter.role] }]}
          >
            {isSerto ? padSertoText(letter.text) : letter.text}
          </Animated.Text>
        ))}
      </View>
      {isJoined && (
        <View style={styles.joined}>
          <Animated.Text
            entering={WORD_FADE}
            maxFontSizeMultiplier={MAX_FONT_SCALE}
            style={[getSertoTextStyle(variant), { color: theme.textPrimary }]}
          >
            {padSertoText(word)}
          </Animated.Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  frame: {
    alignItems: "center",
    justifyContent: "center",
  },
  letters: {
    flexDirection: "row",
    justifyContent: "center",
    alignSelf: "stretch",
  },
  rightToLeft: {
    flexDirection: "row-reverse",
  },
  hidden: {
    opacity: 0,
  },
  joined: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
  },
});
