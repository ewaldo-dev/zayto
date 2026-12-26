import React from "react";
import { FlatList, StyleSheet, View } from "react-native";
import { Volume2 } from "lucide-react-native";
import { BottomSheet } from "../../../components/suryoye-ui/BottomSheet";
import { SheetHeader } from "../../../components/suryoye-ui/SheetHeader";
import { SheetActionRow } from "../../../components/suryoye-ui/SheetRows";
import { WordListRow } from "../../../components/suryoye-ui/WordListRow";
import { useSuryoyeTheme } from "../../../theme/colors";
import type { LearningPathListItem } from "../engine/learningPathActionModel";

export interface LearningPathActionItem {
  key: string;
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
  haptic?: boolean;
  onPress: () => void;
}

export interface LearningPathActionSheetProps {
  visible: boolean;
  onClose: () => void;
  listMode: boolean;
  onCloseList?: () => void;
  header: {
    title: string;
    subtitle?: string;
    scoreLabel?: string;
  };
  actions: readonly LearningPathActionItem[];
  list: {
    title: string;
    subtitle?: string;
    items: readonly LearningPathListItem[];
    testID?: string;
    onPlayAudio: (item: LearningPathListItem) => void;
  };
}

/**
 * Unified learning-path stop action panel shared by ChapterActionModal and
 * ScriptLessonActionModal. Supports action menu mode and scrollable FlatList
 * preview mode with audio playback.
 */
export const LearningPathActionSheet: React.FC<LearningPathActionSheetProps> = ({
  visible,
  onClose,
  listMode,
  onCloseList,
  header,
  actions,
  list,
}) => {
  const theme = useSuryoyeTheme();

  const renderListItem = ({ item, index }: { item: LearningPathListItem; index: number }) => {
    const hasAudio = Boolean(item.audioUrl || item.audioAltUrl);
    const isLast = index === list.items.length - 1;

    if (item.sertoPosition === "leading") {
      return (
        <WordListRow
          primaryText={item.primaryText}
          secondaryText={item.secondaryText}
          serto={item.serto}
          cleanSerto={false}
          sertoPosition="leading"
          sertoVariant="lg"
          showDivider={!isLast}
          onPress={hasAudio && item.rowPressPlaysAudio ? () => list.onPlayAudio(item) : undefined}
          accessibilityLabel={
            hasAudio && item.rowPressPlaysAudio ? item.audioAccessibilityLabel : undefined
          }
          trailing={hasAudio ? <Volume2 size={16} color={theme.textSecondary} /> : undefined}
        />
      );
    }

    return (
      <WordListRow
        primaryText={item.primaryText}
        secondaryText={item.secondaryText}
        serto={item.serto}
        cleanSerto={false}
        sertoPosition="trailing"
        sertoVariant="md"
        showDivider={!isLast}
        audio={
          hasAudio
            ? {
                onPress: () => list.onPlayAudio(item),
                accessibilityLabel: item.audioAccessibilityLabel,
              }
            : undefined
        }
      />
    );
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      scrollable={!listMode}
      maxHeight="82%"
      contentPaddingHorizontal={20}
      minBottomPadding={28}
      header={
        !listMode ? (
          <SheetHeader
            title={header.title}
            subtitle={header.subtitle}
            pill={header.scoreLabel ? { label: header.scoreLabel, tone: "olive" } : undefined}
            onClose={onClose}
          />
        ) : undefined
      }
    >
      {!listMode ? (
        <View style={styles.actionList}>
          {actions.map((action) => (
            <SheetActionRow
              key={action.key}
              icon={action.icon}
              title={action.title}
              subtitle={action.subtitle}
              haptic={action.haptic}
              onPress={action.onPress}
            />
          ))}
        </View>
      ) : (
        <View style={styles.listContainer}>
          <SheetHeader
            title={list.title}
            subtitle={list.subtitle}
            onClose={onCloseList ?? onClose}
          />

          <FlatList
            testID={list.testID}
            data={list.items}
            keyExtractor={(item) => item.id}
            style={styles.flatList}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator
            nestedScrollEnabled
            keyboardShouldPersistTaps="handled"
            initialNumToRender={16}
            renderItem={renderListItem}
          />
        </View>
      )}
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  actionList: {
    gap: 10,
  },
  listContainer: {
    flexShrink: 1,
    minHeight: 0,
  },
  flatList: {
    flexGrow: 0,
    flexShrink: 1,
    minHeight: 0,
  },
  listContent: {
    paddingBottom: 12,
  },
});
