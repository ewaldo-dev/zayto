import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { ArrowRight, BookOpen, Clock, Volume2 } from "lucide-react-native";
import { useSuryoyeTheme } from "../../../theme/colors";
import { cleanSertoDisplay } from "../../../engine/suraytLinguistics";
import { padSertoText, SURAYT_FONTS } from "../../../theme/typography";
import type { ChapterStoryDefinition } from "../model/chapterStoryCurriculum";
import { estimateStoryMinutes } from "../model/chapterStoryModel";

interface StoryIntroViewProps {
  story: ChapterStoryDefinition;
  sentenceCount: number;
  isPreviouslyCompleted: boolean;
  onStart: () => void;
  onOpenPostReview: () => void;
}

/**
 * Step 1 of Chapter Story Mode: activates top-down story schema with a single
 * Dutch context sentence, Serto/Latin title, and a calm primary CTA.
 */
export const StoryIntroView: React.FC<StoryIntroViewProps> = ({
  story,
  sentenceCount,
  isPreviouslyCompleted,
  onStart,
  onOpenPostReview,
}) => {
  const theme = useSuryoyeTheme();
  const minutes = estimateStoryMinutes(sentenceCount);

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.bodyWrap} showsVerticalScrollIndicator={false}>
        <View
          style={[
            styles.iconCircle,
            { backgroundColor: theme.primarySoft, borderColor: theme.border },
          ]}
        >
          <BookOpen size={28} color={theme.primaryText} />
        </View>

        <Text style={[styles.kicker, { color: theme.primaryText }]}>
          HOOFDSTUKVERHAAL {story.sourceSection}
        </Text>

        {Boolean(story.titleSuraytSerto) && (
          <Text style={[styles.titleSerto, { color: theme.textPrimary }]}>
            {padSertoText(cleanSertoDisplay(story.titleSuraytSerto))}
          </Text>
        )}

        <Text style={[styles.titleLat, { color: theme.textSecondary }]}>
          {story.titleSuraytLat}
        </Text>

        <Text style={[styles.titleNl, { color: theme.textPrimary }]}>{story.titleNl}</Text>

        <View
          style={[
            styles.contextCard,
            { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
          ]}
        >
          <Text style={[styles.contextLabel, { color: theme.textMuted }]}>CONTEXT</Text>
          <Text style={[styles.contextBody, { color: theme.textPrimary }]}>
            {story.contextIntroNl}
          </Text>
        </View>

        <View style={styles.metaRow}>
          <View
            style={[
              styles.metaPill,
              { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
            ]}
          >
            <Volume2 size={14} color={theme.primaryText} />
            <Text style={[styles.metaText, { color: theme.textSecondary }]}>
              {sentenceCount} zinnen met audio
            </Text>
          </View>
          <View
            style={[
              styles.metaPill,
              { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
            ]}
          >
            <Clock size={14} color={theme.textSecondary} />
            <Text style={[styles.metaText, { color: theme.textSecondary }]}>
              Ongeveer {minutes} min
            </Text>
          </View>
        </View>

        <Text style={[styles.tipText, { color: theme.textMuted }]}>
          Luister en lees op eigen tempo mee. Tik op een onderstreept woord voor directe uitleg, en
          beantwoord daarna 2 korte begripsvragen.
        </Text>
      </ScrollView>

      <View style={styles.footerActions}>
        <Pressable
          onPress={onStart}
          accessibilityRole="button"
          accessibilityLabel="Start verhaal"
          style={({ pressed }) => [
            styles.primaryBtn,
            { backgroundColor: theme.primary, opacity: pressed ? 0.88 : 1 },
          ]}
        >
          <Text style={[styles.primaryBtnText, { color: theme.onPrimary }]}>Start verhaal</Text>
          <ArrowRight size={18} color={theme.onPrimary} />
        </Pressable>

        {isPreviouslyCompleted && (
          <Pressable
            onPress={onOpenPostReview}
            accessibilityRole="button"
            accessibilityLabel="Teruglezen met vertaling"
            style={({ pressed }) => [
              styles.secondaryBtn,
              {
                backgroundColor: theme.surfaceElevated,
                borderColor: theme.border,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            <BookOpen size={15} color={theme.textSecondary} />
            <Text style={[styles.secondaryBtnText, { color: theme.textSecondary }]}>
              Teruglezen met vertaling
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingTop: 20,
    paddingBottom: 20,
  },
  bodyWrap: {
    alignItems: "center",
    gap: 10,
  },
  iconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  kicker: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11,
    letterSpacing: 1.1,
  },
  titleSerto: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 28,
    lineHeight: 44,
    paddingHorizontal: 8,
    includeFontPadding: true,
    writingDirection: "rtl",
    textAlign: "center",
  },
  titleLat: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 14,
    textAlign: "center",
  },
  titleNl: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 21,
    textAlign: "center",
    marginTop: 2,
  },
  contextCard: {
    width: "100%",
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 6,
    marginTop: 8,
  },
  contextLabel: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 10,
    letterSpacing: 1,
  },
  contextBody: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 15,
    lineHeight: 22,
  },
  metaRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 8,
    marginTop: 4,
  },
  metaPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  metaText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
  },
  tipText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
    lineHeight: 19,
    textAlign: "center",
    marginTop: 6,
    paddingHorizontal: 8,
  },
  footerActions: {
    gap: 10,
  },
  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 16,
    paddingVertical: 15,
    paddingHorizontal: 20,
    minHeight: 52,
  },
  primaryBtnText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 16,
  },
  secondaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 18,
  },
  secondaryBtnText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13.5,
  },
});
