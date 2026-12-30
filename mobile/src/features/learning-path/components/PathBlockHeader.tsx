import React from "react";
import { StyleSheet, Text } from "react-native";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";
import {
  ChapterNodeModel,
  formatBlockHeaderNl,
  resolveRailConnectors,
} from "../engine/learnPathPhaseModel";
import { PathRailTextRow } from "./PathRailNode";

interface PathBlockHeaderProps {
  blockNumber: number;
  chapters: readonly ChapterNodeModel[];
}

export const PathBlockHeader: React.FC<PathBlockHeaderProps> = ({ blockNumber, chapters }) => {
  const theme = useSuryoyeTheme();
  const { isFirst, isPassed, isCurrent, isReadyForExam } = chapters[0];
  const { topConnector } = resolveRailConnectors({
    isFirst,
    isPassed,
    isCurrentOrReady: isCurrent || isReadyForExam,
  });
  const passedCount = chapters.filter((chapter) => chapter.isPassed).length;

  return (
    <PathRailTextRow connector={topConnector}>
      <Text accessibilityRole="header" style={[styles.title, { color: theme.textSecondary }]}>
        {formatBlockHeaderNl(blockNumber, passedCount, chapters.length)}
      </Text>
    </PathRailTextRow>
  );
};

const styles = StyleSheet.create({
  title: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
    lineHeight: 16,
    flexShrink: 1,
  },
});
