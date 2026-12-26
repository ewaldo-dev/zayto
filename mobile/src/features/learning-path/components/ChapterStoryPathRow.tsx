import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { BookOpen, Lock } from "lucide-react-native";
import type { ChapterStoryProgress } from "../../../core/db/repositories";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";
import type { ChapterStoryDefinition } from "../../chapter-story/model/chapterStoryCurriculum";
import type { ChapterStoryRailState } from "../../chapter-story/model/chapterStoryModel";
import { PathRailNodeProps, PathStopRow } from "./PathRailNode";
import { PathRow } from "./PathRow";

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

  const topConnector: PathRailNodeProps["topConnector"] = isLocked
    ? "default"
    : isCompleted
      ? "completedMuted"
      : "completed";
  const bottomConnector: PathRailNodeProps["bottomConnector"] = isCompleted
    ? "completedMuted"
    : "default";

  const rail: PathRailNodeProps = isCompleted
    ? {
        variant: "done",
        icon: <BookOpen size={11} color={theme.onOlive} strokeWidth={2.5} />,
        topConnector,
        bottomConnector,
      }
    : isAvailable
      ? {
          variant: "storyAvailable",
          icon: <BookOpen size={12} color={theme.primaryText} />,
          topConnector,
          bottomConnector,
        }
      : {
          variant: "locked",
          icon: <Lock size={10} color={theme.textMuted} />,
          topConnector,
          bottomConnector,
        };

  const completedSubtitle =
    typeof progress?.bestScore === "number" ? `Verhaal (${progress.bestScore}%)` : "Gelezen";

  return (
    <PathStopRow rail={rail} compact={isCompleted}>
      {isAvailable ? (
        <Pressable
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={`Hoofdstukverhaal: ${story.titleNl}`}
          style={({ pressed }) => [
            styles.availableCard,
            {
              backgroundColor: theme.surfaceElevated,
              borderColor: theme.primary,
              opacity: pressed ? 0.72 : 1,
            },
          ]}
        >
          <View style={styles.textCol}>
            <Text style={[styles.rowTitle, { color: theme.textPrimary }]}>{story.titleNl}</Text>
            <Text style={[styles.availableSub, { color: theme.textSecondary }]}>
              Luisteren, meelezen en 2 vragen
            </Text>
          </View>

          <View style={[styles.startBadge, { backgroundColor: theme.primarySoft }]}>
            <Text style={[styles.startBadgeText, { color: theme.primaryText }]}>Lees</Text>
          </View>
        </Pressable>
      ) : (
        <PathRow
          title={story.titleNl}
          subtitle={isCompleted ? completedSubtitle : "Verhaal"}
          titleTone="muted"
          subtitleTone={isCompleted ? "olive" : "muted"}
          titleSize="sm"
          density="compact"
          dimmed={isLocked}
          accessibilityLabel={`Hoofdstukverhaal: ${story.titleNl}`}
          onPress={onPress}
        />
      )}
    </PathStopRow>
  );
};

const styles = StyleSheet.create({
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
  textCol: {
    flex: 1,
    minWidth: 0,
  },
  rowTitle: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13.5,
    lineHeight: 19,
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
});
