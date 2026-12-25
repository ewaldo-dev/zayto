import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Volume2 } from "lucide-react-native";
import * as Haptics from "expo-haptics";
import { triggerImpactHaptic } from "../../../core/utils/hapticsUtils";
import { useSuryoyeTheme } from "../../../theme/colors";
import { WordRow } from "../../../db/schema";
import { suraytAudio } from "../../../engine/audio";
import { DualScriptText } from "../../../components/typography/DualScriptText";

interface WordOfTheDayCardProps {
  word: WordRow;
}

export const WordOfTheDayCard: React.FC<WordOfTheDayCardProps> = ({ word }) => {
  const theme = useSuryoyeTheme();

  return (
    <View
      style={[
        styles.wotdCard,
        {
          backgroundColor: theme.surfaceElevated,
          borderColor: theme.border,
          borderLeftColor: theme.terracotta,
        },
      ]}
    >
      <View style={styles.wotdTopRow}>
        <View style={styles.wotdKickerRow}>
          <Text style={[styles.wotdKicker, { color: theme.terracottaText }]}>WOORD VAN DE DAG</Text>
          <View style={[styles.wotdCategoryPill, { backgroundColor: theme.surface }]}>
            <Text style={[styles.wotdCategoryText, { color: theme.textSecondary }]}>
              {word.category.toUpperCase()}
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.wotdMainRow}>
        <View style={{ flex: 1, paddingRight: 12 }}>
          <DualScriptText
            serto={word.suraytSerto}
            latin={word.suraytLat}
            variant="2xl"
            bold
            interactiveToggle
          />
        </View>

        <Pressable
          onPress={() => {
            triggerImpactHaptic(Haptics.ImpactFeedbackStyle.Light);
            suraytAudio.playPronunciation(word.id, word.audioUrl);
          }}
          style={({ pressed }) => [
            styles.audioCircleBtn,
            {
              backgroundColor: theme.terracotta,
              opacity: pressed ? 0.85 : 1,
              transform: [{ scale: pressed ? 0.94 : 1 }],
            },
          ]}
        >
          <Volume2 size={22} color={theme.onTerracotta} />
        </Pressable>
      </View>

      <View
        style={[
          styles.wotdFooter,
          { backgroundColor: theme.surface, borderTopColor: theme.border },
        ]}
      >
        <Text style={[styles.wotdTranslation, { color: theme.textPrimary }]}>
          {word.translationNl}
        </Text>
        {word.rootRadicals && (
          <Text style={[styles.wotdRoot, { color: theme.terracottaText }]}>
            Wortel: {word.rootRadicals}
          </Text>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wotdCard: {
    borderRadius: 20,
    borderWidth: 1,
    borderLeftWidth: 4,
    overflow: "hidden",
    marginTop: 4,
  },
  wotdTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 18,
    paddingTop: 14,
  },
  wotdKickerRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    columnGap: 8,
    rowGap: 4,
    flexShrink: 1,
    minWidth: 0,
  },
  wotdKicker: { fontFamily: "NotoSans-Bold", fontSize: 10, letterSpacing: 1.1 },
  wotdCategoryPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  wotdCategoryText: { fontFamily: "NotoSans-Bold", fontSize: 9, letterSpacing: 0.7 },
  wotdMainRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  audioCircleBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  wotdFooter: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "baseline",
    gap: 6,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  wotdTranslation: { fontFamily: "NotoSans-Bold", fontSize: 15, flexShrink: 1, minWidth: 0 },
  wotdRoot: { fontFamily: "NotoSans-Bold", fontSize: 12, flexShrink: 0 },
});
