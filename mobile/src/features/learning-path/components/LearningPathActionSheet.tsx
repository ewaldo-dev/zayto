import React from "react";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { Volume2 } from "lucide-react-native";
import { BottomSheet } from "../../../components/suryoye-ui/BottomSheet";
import { SheetHeader } from "../../../components/suryoye-ui/SheetHeader";
import { SheetActionRow } from "../../../components/suryoye-ui/SheetRows";
import { triggerSelectionHaptic } from "../../../core/utils/hapticsUtils";
import { useSuryoyeTheme } from "../../../theme/colors";
import { padSertoText, SURAYT_FONTS } from "../../../theme/typography";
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

  const renderListItem = ({ item }: { item: LearningPathListItem }) => {
    const hasAudio = Boolean(item.audioUrl || item.audioAltUrl);

    if (item.sertoPosition === "leading") {
      return (
        <Pressable
          disabled={!hasAudio || !item.rowPressPlaysAudio}
          onPress={() => {
            if (!hasAudio || !item.rowPressPlaysAudio) return;
            triggerSelectionHaptic();
            list.onPlayAudio(item);
          }}
          accessibilityRole={hasAudio && item.rowPressPlaysAudio ? "button" : undefined}
          accessibilityLabel={
            hasAudio && item.rowPressPlaysAudio ? item.audioAccessibilityLabel : undefined
          }
          style={({ pressed }) => [
            styles.entryRow,
            {
              borderBottomColor: theme.border,
              opacity: pressed && hasAudio && item.rowPressPlaysAudio ? 0.72 : 1,
            },
          ]}
        >
          <Text style={[styles.leadingSerto, { color: theme.primaryText }]}>
            {padSertoText(item.serto)}
          </Text>
          <View style={styles.rowTextWrap}>
            <Text style={[styles.rowPrimary, { color: theme.textPrimary }]}>
              {item.primaryText}
            </Text>
            {Boolean(item.secondaryText) && (
              <Text style={[styles.entrySecondary, { color: theme.textMuted }]}>
                {item.secondaryText}
              </Text>
            )}
          </View>
          {hasAudio && <Volume2 size={16} color={theme.textSecondary} />}
        </Pressable>
      );
    }

    return (
      <View style={[styles.wordRow, { borderBottomColor: theme.border }]}>
        <View style={styles.rowTextWrap}>
          <Text style={[styles.rowPrimary, { color: theme.textPrimary }]}>{item.primaryText}</Text>
          {Boolean(item.secondaryText) && (
            <Text style={[styles.wordSecondary, { color: theme.textSecondary }]}>
              {item.secondaryText}
            </Text>
          )}
        </View>

        <Text style={[styles.trailingSerto, { color: theme.textPrimary }]}>
          {padSertoText(item.serto)}
        </Text>

        {hasAudio && (
          <Pressable
            onPress={() => list.onPlayAudio(item)}
            style={[styles.wordAudioBtn, { backgroundColor: theme.primarySoft }]}
            accessibilityRole="button"
            accessibilityLabel={item.audioAccessibilityLabel}
          >
            <Volume2 size={16} color={theme.primaryText} />
          </Pressable>
        )}
      </View>
    );
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      maxHeight="82%"
      contentPaddingHorizontal={20}
      minBottomPadding={28}
    >
      {!listMode ? (
        <>
          <SheetHeader
            title={header.title}
            subtitle={header.subtitle}
            pill={header.scoreLabel ? { label: header.scoreLabel, tone: "olive" } : undefined}
            onClose={onClose}
          />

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
        </>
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
  },
  flatList: {
    flexGrow: 0,
    flexShrink: 1,
  },
  listContent: {
    paddingBottom: 12,
  },
  rowTextWrap: {
    flex: 1,
    minWidth: 0,
  },
  rowPrimary: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 14,
  },
  wordRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  wordSecondary: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    marginTop: 2,
  },
  trailingSerto: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 22,
    lineHeight: 38,
    writingDirection: "rtl",
    includeFontPadding: true,
    paddingHorizontal: 8,
    flexShrink: 0,
  },
  wordAudioBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  entryRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  leadingSerto: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 30,
    lineHeight: 44,
    width: 48,
    textAlign: "center",
    paddingHorizontal: 4,
    includeFontPadding: true,
    writingDirection: "rtl",
    flexShrink: 0,
  },
  entrySecondary: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 11,
    marginTop: 1,
  },
});
