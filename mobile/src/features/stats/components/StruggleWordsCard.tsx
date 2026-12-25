import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Play, Volume2 } from "lucide-react-native";
import * as Haptics from "expo-haptics";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";
import { StruggleWordItem } from "../../../core/db/repositories";
import { suraytAudio } from "../../../engine/audio";
import { DualScriptText } from "../../../components/typography/DualScriptText";

interface StruggleWordsCardProps {
  struggleWords: StruggleWordItem[];
  onPracticeStruggles: () => void;
  embedded?: boolean;
}

export const StruggleWordsCard: React.FC<StruggleWordsCardProps> = ({
  struggleWords,
  onPracticeStruggles,
  embedded = false,
}) => {
  const theme = useSuryoyeTheme();

  return (
    <View
      style={
        embedded
          ? styles.embeddedWrap
          : [styles.card, { backgroundColor: theme.surfaceElevated, borderColor: theme.border }]
      }
    >
      <View style={styles.cardHeader}>
        <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>Moeilijke woorden</Text>
        {struggleWords.length > 0 && (
          <Text style={[styles.cardMeta, { color: theme.terracottaText }]}>
            Top {struggleWords.length}
          </Text>
        )}
      </View>

      {struggleWords.length === 0 ? (
        <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
          Nog geen moeilijke woorden. Zodra je woordjes oefent, verschijnen de lastigste hier
          vanzelf zodat je ze gericht kunt herhalen.
        </Text>
      ) : (
        <View>
          <Pressable
            onPress={async () => {
              await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              onPracticeStruggles();
            }}
            accessibilityRole="button"
            accessibilityLabel="Oefen moeilijke woorden"
            style={({ pressed }) => [
              styles.practiceBtn,
              { backgroundColor: theme.primary, opacity: pressed ? 0.9 : 1 },
            ]}
          >
            <Play size={14} color="#FFFFFF" fill="#FFFFFF" />
            <Text style={styles.practiceBtnText}>Oefen deze woorden</Text>
          </Pressable>

          {struggleWords.map((item, idx) => (
            <View
              key={item.id}
              style={[
                styles.wordRow,
                idx < struggleWords.length - 1 && {
                  borderBottomWidth: 1,
                  borderBottomColor: theme.border,
                },
              ]}
            >
              <View style={styles.wordCol}>
                <DualScriptText serto={item.suraytSerto} latin={item.suraytLat} variant="md" bold />
                <Text style={[styles.wordTrans, { color: theme.textSecondary }]}>
                  {item.translationNl}
                </Text>
              </View>

              <View style={[styles.missPill, { backgroundColor: theme.primarySoft }]}>
                <Text style={[styles.missText, { color: theme.primaryText }]}>
                  {Math.max(1, item.lapses, item.totalReviews - item.totalCorrect)}x fout
                </Text>
              </View>

              {(item.audioUrl || item.audioAltUrl) && (
                <Pressable
                  onPress={async () => {
                    await Haptics.selectionAsync();
                    suraytAudio.playPronunciation(item.id, item.audioUrl, 1.0, item.audioAltUrl);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`Beluister uitspraak van ${item.suraytLat}`}
                  style={[
                    styles.audioBtn,
                    { backgroundColor: theme.surface, borderColor: theme.border },
                  ]}
                >
                  <Volume2 size={16} color={theme.primaryText} />
                </Pressable>
              )}
            </View>
          ))}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    marginBottom: 14,
  },
  embeddedWrap: {
    paddingTop: 0,
  },
  cardHeader: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "baseline",
    gap: 8,
    marginBottom: 12,
  },
  cardTitle: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 16, flexShrink: 1, minWidth: 0 },
  cardMeta: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 12, flexShrink: 0 },
  emptyText: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 13, lineHeight: 20 },
  practiceBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 12,
    borderRadius: 12,
    marginBottom: 12,
  },
  practiceBtnText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 14, color: "#FFFFFF" },
  wordRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingVertical: 10,
    gap: 8,
  },
  wordCol: {
    flex: 1,
    minWidth: 0,
    paddingRight: 10,
  },
  wordTrans: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 13, marginTop: 2 },
  missPill: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, flexShrink: 0 },
  missText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 11 },
  audioBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
});
