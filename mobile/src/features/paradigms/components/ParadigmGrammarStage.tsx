import React, { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Pill, SegmentedControl } from "@suryoye-ui";
import type { ParadigmEntry } from "../../../core/db/repositories/ParadigmRepository";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";
import { splitPersonWordNl, type GrammarBeatPlan } from "../model/paradigmGrammarBeats";
import { formatParadigmTenseNl } from "../model/paradigmModel";
import { GrammarLetterRow } from "./GrammarLetterRow";

/** Pause on the previous form before a tapped step plays again. */
const REPLAY_PAUSE_MS = 600;

interface ParadigmGrammarStageProps {
  entry: ParadigmEntry;
  plan: GrammarBeatPlan;
  beatIndex: number;
  showSerto: boolean;
  onSelectBeat: (index: number) => void;
}

/**
 * Opening screen of a paradigm lesson: the learner steps through 2-4 forms of the word and
 * sees which letters stay, change or join, in Serto and Latin at the same time.
 */
export const ParadigmGrammarStage: React.FC<ParadigmGrammarStageProps> = ({
  entry,
  plan,
  beatIndex,
  showSerto,
  onSelectBeat,
}) => {
  const theme = useSuryoyeTheme();
  const [isReplaying, setIsReplaying] = useState(false);

  useEffect(() => {
    if (!isReplaying) return undefined;
    const timer = setTimeout(() => setIsReplaying(false), REPLAY_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [isReplaying]);

  const { introNl, beats } = plan;
  const beat = beats[beatIndex];
  const shown = isReplaying && beatIndex > 0 ? beats[beatIndex - 1] : beat;
  const tenseNl = formatParadigmTenseNl(entry.paradigm.tense);
  const hasEnding = beat.latin.some((letter) => letter.role === "ending");
  const [before, person, after] = splitPersonWordNl(beat.translationNl ?? "");

  return (
    <View testID="paradigm-grammar-stage" style={styles.container}>
      <View style={styles.titleRow}>
        <Text style={[styles.title, { color: theme.textPrimary }]}>{entry.paradigm.nameNl}</Text>
        {tenseNl && <Pill label={tenseNl} tone="neutral" size="xs" />}
      </View>

      {/* Only on the first step; the space stays so the word does not jump. */}
      <Text
        accessibilityElementsHidden={beatIndex > 0}
        importantForAccessibility={beatIndex > 0 ? "no" : "auto"}
        style={[
          styles.intro,
          { color: theme.textSecondary },
          beatIndex > 0 && styles.introHidden,
        ]}
      >
        {introNl}
      </Text>

      <View
        accessible
        accessibilityLabel={[beat.latinWord, beat.translationNl].filter(Boolean).join(", ")}
        style={styles.word}
      >
        {showSerto && (
          <GrammarLetterRow
            script="serto"
            letters={shown.serto}
            word={shown.sertoWord}
            maxLetters={Math.max(...beats.map((b) => b.serto.length))}
          />
        )}
        <GrammarLetterRow
          script="latin"
          letters={shown.latin}
          word={shown.latinWord}
          maxLetters={Math.max(...beats.map((b) => b.latin.length))}
        />
        <Text style={[styles.translation, { color: theme.textSecondary }]}>
          {before}
          {person.length > 0 && (
            <Text
              style={[styles.person, { color: hasEnding ? theme.primaryText : theme.textPrimary }]}
            >
              {person}
            </Text>
          )}
          {after}
        </Text>
      </View>

      <Text
        testID="paradigm-grammar-caption"
        accessibilityLiveRegion="polite"
        style={[styles.caption, { color: theme.textPrimary }]}
      >
        {beat.captionNl.replace(/\. /g, ".\n")}
      </Text>

      <SegmentedControl
        testID="paradigm-grammar-steps"
        options={beats.map((b) => ({
          value: b.key,
          label: b.labelNl,
          accessibilityLabel: `Toon ${b.labelNl}`,
          testID: `paradigm-grammar-step-${b.key}`,
        }))}
        value={beat.key}
        ignoreReselect={false}
        onChange={(key) => {
          const next = beats.findIndex((b) => b.key === key);
          setIsReplaying(next === beatIndex);
          onSelectBeat(next);
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: 16,
  },
  titleRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
  },
  title: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 20,
    flexShrink: 1,
  },
  intro: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 15,
    lineHeight: 22,
  },
  introHidden: {
    opacity: 0,
  },
  word: {
    alignItems: "center",
    gap: 8,
    paddingVertical: 8,
  },
  translation: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 15,
    lineHeight: 22,
    textAlign: "center",
  },
  person: {
    fontFamily: SURAYT_FONTS.latinBold,
  },
  caption: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 16,
    lineHeight: 23,
    minHeight: 46,
    textAlign: "center",
  },
});
