import React from "react";
import { StyleSheet, Text, View } from "react-native";
import type { DictionaryWordEntry } from "../../../core/db/repositories/WordRepository";
import { cleanLatinDisplay, cleanSertoDisplay } from "../../../engine/suraytLinguistics";
import type { SuryoyeTheme } from "../../../theme/colors";
import { getSertoTextStyle, padSertoText, SURAYT_FONTS } from "../../../theme/typography";
import {
  formatGenderNl,
  formatLessonOrderContextNl,
  formatLessonSectionTitle,
  formatWordTypeNl,
} from "../dictionaryFormatters";

interface WordDetailMetaStripProps {
  entry: DictionaryWordEntry;
  activeLessonOrder?: number | null;
  theme: SuryoyeTheme;
}

const DETAIL_SERTO_STYLE = getSertoTextStyle("sm", false);

/**
 * Compact inline metadata strip replacing the tall bordered metadata table.
 * Renders word type, gender, lesson-order context, and lesson references as calm pills
 * on a wrapping row, with an optional compact line for plural forms or root radicals.
 */
export const WordDetailMetaStrip: React.FC<WordDetailMetaStripProps> = ({
  entry,
  activeLessonOrder,
  theme,
}) => {
  const { word, lessonTitleNl, lessonOrderIndex, hasConjugations } = entry;
  const wordTypeLabel = formatWordTypeNl(word, hasConjugations);
  const genderLabel = formatGenderNl(word.gender);
  const singleLessonLabel =
    lessonOrderIndex !== null ? formatLessonSectionTitle(lessonTitleNl, lessonOrderIndex) : null;
  const multipleLessonLabel =
    entry.lessons.length > 1
      ? `Lessen ${entry.lessons.map((ref) => ref.orderIndex).join(", ")}`
      : null;
  const lessonNumberVisible =
    multipleLessonLabel !== null ||
    (singleLessonLabel !== null &&
      lessonOrderIndex !== null &&
      new RegExp(`\\b${lessonOrderIndex}\\b`).test(singleLessonLabel));
  const lessonContextLabel = formatLessonOrderContextNl(lessonOrderIndex, activeLessonOrder, {
    lessonNumberVisible,
  });

  const pills: string[] = [];
  if (wordTypeLabel) pills.push(wordTypeLabel);
  if (genderLabel) pills.push(genderLabel);
  if (lessonContextLabel) pills.push(lessonContextLabel);
  if (multipleLessonLabel) pills.push(multipleLessonLabel);
  else if (singleLessonLabel) pills.push(singleLessonLabel);

  const hasPlural = Boolean(word.pluralLat || word.pluralSerto);
  const hasRoot = Boolean(word.rootRadicals);

  return (
    <View style={styles.container}>
      <View style={styles.pillRow}>
        {pills.map((label, idx) => (
          <View
            key={`${label}_${idx}`}
            style={[styles.pill, { backgroundColor: theme.surface, borderColor: theme.border }]}
          >
            <Text style={[styles.pillText, { color: theme.textSecondary }]} numberOfLines={1}>
              {label}
            </Text>
          </View>
        ))}
      </View>

      {(hasPlural || hasRoot) && (
        <View style={styles.extraMetaWrap}>
          {hasPlural && (
            <View style={styles.extraMetaRow}>
              <Text style={[styles.extraKey, { color: theme.textMuted }]}>Meervoud:</Text>
              {word.pluralLat ? (
                <Text style={[styles.extraVal, { color: theme.textPrimary }]}>
                  {cleanLatinDisplay(word.pluralLat)}
                </Text>
              ) : null}
              {word.pluralSerto ? (
                <Text style={[DETAIL_SERTO_STYLE, { color: theme.textPrimary }]}>
                  {padSertoText(cleanSertoDisplay(word.pluralSerto))}
                </Text>
              ) : null}
            </View>
          )}
          {hasRoot && (
            <View style={styles.extraMetaRow}>
              <Text style={[styles.extraKey, { color: theme.textMuted }]}>Wortel:</Text>
              <Text style={[styles.extraVal, { color: theme.textPrimary }]}>
                {word.rootRadicals}
              </Text>
            </View>
          )}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: 6,
  },
  pillRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  pill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    maxWidth: "100%",
  },
  pillText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11,
  },
  extraMetaWrap: {
    gap: 4,
    paddingTop: 2,
  },
  extraMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6,
  },
  extraKey: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
  },
  extraVal: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
  },
});
