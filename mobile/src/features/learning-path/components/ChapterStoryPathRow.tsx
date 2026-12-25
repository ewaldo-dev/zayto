import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { BookOpen, Lock } from "lucide-react-native";
import type { ChapterStoryProgress } from "../../../core/db/repositories";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";
import type { ChapterStoryDefinition } from "../../chapter-story/model/chapterStoryCurriculum";
import type { ChapterStoryRailState } from "../../chapter-story/model/chapterStoryModel";

interface ChapterStoryPathRowProps {
  story: ChapterStoryDefinition;
  state: ChapterStoryRailState;
  progress: ChapterStoryProgress | undefined;
  onPress: () => void;
}

/**
 * Compact inline Learning Path rail row anchored directly after a chapter family's
 * final sub-lesson (or standalone narrative chapter) to unlock the textbook story.
 */
export const ChapterStoryPathRow: React.FC<ChapterStoryPathRowProps> = ({
  story,
  state,
  progress,
  onPress,
}) => {
  const theme = useSuryoyeTheme();
  const isLocked = state === "locked";
  const isAvailable = state === "available";
  const isCompleted = state === "completed";

  return (
    <View style={styles.stopRow}>
      <View style={styles.railCol}>
        <View
          style={[
            styles.railHalf,
            {
              backgroundColor: isLocked ? theme.border : theme.olive,
              opacity: isCompleted ? 0.55 : 1,
            },
          ]}
        />
        <View
          style={[
            isCompleted ? styles.nodeDone : styles.nodeSmall,
            {
              backgroundColor: isCompleted
                ? theme.olive
                : isAvailable
                  ? theme.primarySoft
                  : theme.surface,
              borderColor: isCompleted ? theme.olive : isAvailable ? theme.primary : theme.border,
            },
          ]}
        >
          {isCompleted ? (
            <BookOpen size={11} color={theme.onOlive} strokeWidth={2.5} />
          ) : isAvailable ? (
            <BookOpen size={12} color={theme.primaryText} />
          ) : (
            <Lock size={10} color={theme.textMuted} />
          )}
        </View>
        <View
          style={[
            styles.railHalf,
            {
              backgroundColor: isCompleted ? theme.olive : theme.border,
              opacity: isCompleted ? 0.55 : 1,
            },
          ]}
        />
      </View>

      <View style={[styles.contentCol, isCompleted && styles.contentColCompact]}>
        <Pressable
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={`Hoofdstukverhaal: ${story.titleNl}`}
          style={({ pressed }) => [
            isAvailable
              ? [
                  styles.availableCard,
                  {
                    backgroundColor: theme.surfaceElevated,
                    borderColor: theme.primary,
                  },
                ]
              : styles.plainRow,
            { opacity: pressed ? 0.72 : isLocked ? 0.65 : 1 },
          ]}
        >
          <View style={styles.textCol}>
            <Text
              style={[
                isCompleted ? styles.completedTitle : styles.rowTitle,
                {
                  color: isLocked
                    ? theme.textMuted
                    : isCompleted
                      ? theme.textMuted
                      : theme.textPrimary,
                },
              ]}
            >
              {story.titleNl}
            </Text>
            {isAvailable && (
              <Text style={[styles.availableSub, { color: theme.textSecondary }]}>
                Luisteren, meelezen en 2 vragen
              </Text>
            )}
            {isCompleted && (
              <Text style={[styles.tagDone, { color: theme.oliveText }]}>
                {typeof progress?.bestScore === "number"
                  ? `Verhaal (${progress.bestScore}%)`
                  : "Gelezen"}
              </Text>
            )}
            {isLocked && (
              <Text style={[styles.lockedTag, { color: theme.textMuted }]}>Verhaal</Text>
            )}
          </View>

          {isAvailable && (
            <View style={[styles.startBadge, { backgroundColor: theme.primarySoft }]}>
              <Text style={[styles.startBadgeText, { color: theme.primaryText }]}>Lees</Text>
            </View>
          )}
        </Pressable>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  stopRow: {
    flexDirection: "row",
    alignItems: "stretch",
  },
  railCol: {
    width: 34,
    alignItems: "center",
    marginRight: 12,
  },
  railHalf: {
    width: 2,
    flex: 1,
  },
  nodeDone: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  nodeSmall: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  contentCol: {
    flex: 1,
    justifyContent: "center",
    paddingVertical: 4,
  },
  contentColCompact: {
    paddingVertical: 2,
  },
  availableCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    borderRadius: 14,
    borderWidth: 1.25,
    paddingHorizontal: 13,
    paddingVertical: 11,
    gap: 10,
  },
  plainRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    paddingVertical: 8,
    paddingRight: 6,
    gap: 8,
  },
  textCol: { flex: 1, minWidth: 0 },
  rowTitle: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13.5,
    lineHeight: 19,
    flexShrink: 1,
  },
  completedTitle: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
    lineHeight: 18,
    flexShrink: 1,
  },
  availableSub: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    lineHeight: 17,
    marginTop: 2,
    flexShrink: 1,
  },
  startBadge: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginTop: 1,
    flexShrink: 0,
  },
  startBadgeText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11.5,
  },
  tagDone: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11,
    lineHeight: 15,
    marginTop: 2,
    opacity: 0.85,
  },
  lockedTag: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 11.5,
    lineHeight: 15,
    marginTop: 2,
  },
});
