import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Pill, SegmentedControl } from "@suryoye-ui";
import { BoundAudioIconButton } from "../../../components/audio/BoundAudioIconButton";
import type { ParadigmEntry } from "../../../core/db/repositories/ParadigmRepository";
import { suraytAudio } from "../../../engine/audio";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";
import { resolveFormAudioId, type GrammarPlayback } from "../hooks/useGrammarPlayback";
import { splitPersonWordNl } from "../model/paradigmGrammarBeats";
import type { ParadigmGrammarStep } from "../model/paradigmLessonBuilder";
import { formatParadigmTenseNl } from "../model/paradigmModel";
import { GrammarLetterRow } from "./GrammarLetterRow";

interface ParadigmGrammarStageProps {
  entry: ParadigmEntry;
  step: ParadigmGrammarStep;
  playback: GrammarPlayback;
  showSerto: boolean;
}

/**
 * Opens a series: the learner steps through the forms of that series and sees which letters
 * stay, change or join, in Serto and Latin at the same time, and hears forms with a recording.
 */
export const ParadigmGrammarStage: React.FC<ParadigmGrammarStageProps> = ({
  entry,
  step,
  playback,
  showSerto,
}) => {
  const theme = useSuryoyeTheme();
  const { introNl, beats } = step;
  const { beatIndex, shownIndex, seenCount, isReady } = playback;
  const beat = beats[beatIndex];
  const shown = beats[shownIndex];
  const hasAudio = Boolean(beat.form.audioUrl || beat.form.audioAltUrl);
  const seriesHasAudio = beats.some((b) => b.form.audioUrl || b.form.audioAltUrl);
  const tenseNl = formatParadigmTenseNl(entry.paradigm.tense);
  const hasEnding = beat.latin.some((letter) => letter.role === "ending");
  const [before, person, after] = splitPersonWordNl(beat.translationNl);

  return (
    <View testID="paradigm-grammar-stage" style={styles.container}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Text style={[styles.title, { color: theme.textPrimary }]}>{entry.paradigm.nameNl}</Text>
          {tenseNl && <Pill label={tenseNl} tone="neutral" size="xs" />}
        </View>
        <Text style={[styles.subtitle, { color: theme.textSecondary }]}>{step.clusterLabelNl}</Text>
      </View>

      {/* Only on the first form; the space stays so the word does not jump. */}
      {introNl && (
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
      )}

      <View
        accessible
        accessibilityLabel={beat.latinWord}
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
      </View>

      <View style={[styles.translationRow, seriesHasAudio && styles.audioHeight]}>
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
        {hasAudio && (
          <BoundAudioIconButton
            itemId={resolveFormAudioId(beat.form)}
            size="md"
            accessibilityLabel={`Beluister ${beat.translationNl}`}
            stopAccessibilityLabel="Stop uitspraak"
            onPress={
              isReady
                ? () =>
                    void suraytAudio.togglePronunciation(
                      resolveFormAudioId(beat.form),
                      beat.form.audioUrl,
                      1.0,
                      beat.form.audioAltUrl
                    )
                : undefined
            }
          />
        )}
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
        options={beats.map((b, index) => ({
          value: b.key,
          label: b.labelNl,
          accessibilityLabel: `Toon ${b.labelNl}`,
          disabled: index > beatIndex && index >= seenCount,
          testID: `paradigm-grammar-step-${b.key}`,
        }))}
        value={beat.key}
        ignoreReselect={false}
        onChange={(key) => playback.select(beats.findIndex((b) => b.key === key))}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: 16,
  },
  header: {
    gap: 4,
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
  subtitle: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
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
  },
  translationRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    marginTop: -8,
  },
  // Same height for every form of the series, so the lines below stay in place
  audioHeight: {
    minHeight: 44,
  },
  translation: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 15,
    lineHeight: 22,
    flexShrink: 1,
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
