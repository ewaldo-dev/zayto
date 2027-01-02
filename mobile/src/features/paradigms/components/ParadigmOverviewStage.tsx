import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Volume2 } from "lucide-react-native";
import { Pill, SurfaceCard } from "@suryoye-ui";
import { BoundAudioIconButton } from "../../../components/audio/BoundAudioIconButton";
import type { ParadigmEntry } from "../../../core/db/repositories/ParadigmRepository";
import { suraytAudio } from "../../../engine/audio";
import { cleanLatinDisplay, cleanSertoDisplay } from "../../../engine/suraytLinguistics";
import type { ScriptDisplayMode } from "../../../core/preferences/userPreferencesModel";
import type { SuryoyeTheme } from "../../../theme/colors";
import { getSertoTextStyle, padSertoText, SURAYT_FONTS } from "../../../theme/typography";
import {
  resolveParadigmPatternKey,
  splitStemAndEnding,
} from "../model/paradigmGrammarCards";
import {
  cleanParadigmTranslationNl,
  formatParadigmPersonFullNl,
  formatParadigmTenseNl,
} from "../model/paradigmModel";
import {
  formatParadigmClusterSubtitleNl,
  type ParadigmOverviewStep,
} from "../model/paradigmLessonBuilder";

const ROW_SERTO_STYLE = getSertoTextStyle("md", false);

interface ParadigmOverviewStageProps {
  entry: ParadigmEntry;
  step: ParadigmOverviewStep;
  scriptMode: ScriptDisplayMode;
  theme: SuryoyeTheme;
  /** Optional Phase 5 introductory grammar card rendered above the table. */
  introBanner?: React.ReactNode;
}

/**
 * Renders one canonical paradigm cluster overview with an optional compact audio anchor
 * banner at the top of Overview 1 (without reordering the paradigm rows).
 */
export const ParadigmOverviewStage: React.FC<ParadigmOverviewStageProps> = ({
  entry,
  step,
  scriptMode,
  theme,
  introBanner,
}) => {
  const tenseNl = formatParadigmTenseNl(entry.paradigm.tense);
  const subtitleNl = formatParadigmClusterSubtitleNl(step);
  const showSerto = scriptMode !== "latin_only";
  const patternKey = resolveParadigmPatternKey(entry);

  const anchorAudioId = step.audioAnchor
    ? (step.audioAnchor.wordId ?? `${step.audioAnchor.paradigmId}_${step.audioAnchor.person}`)
    : null;
  const sentenceAnchor = step.sentenceAnchor;

  return (
    <View style={styles.container}>
      <View style={styles.headerBlock}>
        <View style={styles.titleRow}>
          <Text style={[styles.title, { color: theme.textPrimary }]}>{entry.paradigm.nameNl}</Text>
          {tenseNl && <Pill label={tenseNl} tone="neutral" size="xs" />}
        </View>
        <Text style={[styles.subtitle, { color: theme.textSecondary }]}>{subtitleNl}</Text>
      </View>

      {step.audioAnchor && anchorAudioId && (
        <SurfaceCard tone="surface" padding="sm" style={styles.anchorCard}>
          <View style={styles.anchorRow}>
            <View style={styles.anchorTextCol}>
              <View style={styles.anchorBadgeRow}>
                <Volume2 size={14} color={theme.goldText} />
                <Text style={[styles.anchorLabel, { color: theme.goldText }]}>
                  Eerst horen (klankanker)
                </Text>
              </View>
              <Text style={[styles.anchorValue, { color: theme.textPrimary }]}>
                {cleanLatinDisplay(step.audioAnchor.suraytLat)} ({step.audioAnchor.translationNl})
              </Text>
            </View>
            <BoundAudioIconButton
              itemId={anchorAudioId}
              size="md"
              accessibilityLabel={`Beluister ${step.audioAnchor.translationNl}`}
              stopAccessibilityLabel="Stop uitspraak"
              onPress={() => {
                suraytAudio.togglePronunciation(
                  anchorAudioId,
                  step.audioAnchor?.audioUrl ?? null,
                  1.0,
                  step.audioAnchor?.audioAltUrl ?? null
                );
              }}
            />
          </View>
        </SurfaceCard>
      )}

      {!step.audioAnchor && sentenceAnchor && (
        <SurfaceCard tone="surface" padding="sm" style={styles.anchorCard}>
          <View style={styles.anchorRow}>
            <View style={styles.anchorTextCol}>
              <View style={styles.anchorBadgeRow}>
                <Volume2 size={14} color={theme.goldText} />
                <Text style={[styles.anchorLabel, { color: theme.goldText }]}>
                  Hoor in een zin
                </Text>
              </View>
              <Text style={[styles.anchorValue, { color: theme.textPrimary }]}>
                {cleanLatinDisplay(sentenceAnchor.sentence.suraytLat)}
              </Text>
              <Text style={[styles.anchorSub, { color: theme.textSecondary }]}>
                {sentenceAnchor.sentence.translationNl}
              </Text>
            </View>
            <BoundAudioIconButton
              itemId={sentenceAnchor.sentence.id}
              size="md"
              accessibilityLabel="Beluister voorbeeldzin"
              stopAccessibilityLabel="Stop voorbeeldzin"
              onPress={() => {
                suraytAudio.togglePronunciation(
                  sentenceAnchor.sentence.id,
                  sentenceAnchor.sentence.audioUrl,
                  1.0,
                  sentenceAnchor.sentence.audioAltUrl
                );
              }}
            />
          </View>
        </SurfaceCard>
      )}

      {introBanner}

      <SurfaceCard tone="elevated" padding="none" style={styles.tableCard}>
        {step.forms.map((form, idx) => {
          const hasFormAudio = Boolean(form.audioUrl || form.audioAltUrl);
          const formAudioId = form.wordId ?? `${form.paradigmId}_${form.person}`;
          const sertoDisplay = padSertoText(cleanSertoDisplay(form.suraytSerto));
          const cleanNl = cleanParadigmTranslationNl(form.translationNl);
          const split = splitStemAndEnding(form, patternKey);
          return (
            <View
              key={form.person}
              style={[
                styles.formRow,
                idx > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.border },
              ]}
            >
              <View style={styles.formLeftCol}>
                <Text style={[styles.personLabel, { color: theme.textMuted }]}>
                  {formatParadigmPersonFullNl(form.person)}
                </Text>
                <Text style={[styles.latinText, { color: theme.textPrimary }]}>
                  {cleanLatinDisplay(split.stem)}
                  {split.ending.length > 0 && (
                    <Text style={{ color: theme.primaryText }}>{split.ending}</Text>
                  )}
                </Text>
                <Text style={[styles.nlText, { color: theme.textSecondary }]}>{cleanNl}</Text>
              </View>

              <View style={styles.formRightCol}>
                {showSerto && sertoDisplay.length > 0 && (
                  <Text style={[ROW_SERTO_STYLE, styles.sertoText, { color: theme.textPrimary }]}>
                    {sertoDisplay}
                  </Text>
                )}
                {hasFormAudio && (
                  <BoundAudioIconButton
                    itemId={formAudioId}
                    size="sm"
                    accessibilityLabel={`Beluister ${cleanNl}`}
                    stopAccessibilityLabel="Stop uitspraak"
                    onPress={() => {
                      suraytAudio.togglePronunciation(
                        formAudioId,
                        form.audioUrl,
                        1.0,
                        form.audioAltUrl
                      );
                    }}
                  />
                )}
              </View>
            </View>
          );
        })}
      </SurfaceCard>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: 12,
  },
  headerBlock: {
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
  anchorCard: {
    gap: 6,
  },
  anchorRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  anchorTextCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  anchorBadgeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  anchorLabel: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
    flexShrink: 1,
  },
  anchorValue: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 14,
  },
  anchorSub: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
  },
  hardopHint: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    lineHeight: 17,
    flex: 1,
    flexShrink: 1,
  },
  tableCard: {
    overflow: "hidden",
  },
  formRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 11,
    gap: 10,
  },
  formLeftCol: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  formRightCol: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexShrink: 0,
  },
  personLabel: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 11,
  },
  latinText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 15,
  },
  nlText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
  },
  sertoText: {
    textAlign: "right",
  },
  disclaimerText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 10,
    lineHeight: 14,
  },
});
