import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Play } from "lucide-react-native";
import { BoundAudioIconButton } from "../../../components/audio/BoundAudioIconButton";
import { EmptyStateView, Pill, SectionHeader, SurfaceCard, SuryoyeButton } from "@suryoye-ui";
import { useSuryoyeTheme } from "../../../theme/colors";
import { CARD_SHADOW } from "../../../theme/tokens";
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

  const content = (
    <>
      <SectionHeader
        variant="title"
        title="Moeilijke woorden"
        right={
          struggleWords.length > 0 ? (
            <Text style={[styles.cardMeta, { color: theme.terracottaText }]}>
              Top {struggleWords.length}
            </Text>
          ) : undefined
        }
        style={styles.cardHeader}
      />

      {struggleWords.length === 0 ? (
        <EmptyStateView
          variant="inline"
          message="Nog geen moeilijke woorden. Zodra je woordjes oefent, verschijnen de lastigste hier vanzelf zodat je ze gericht kunt herhalen."
        />
      ) : (
        <View>
          <SuryoyeButton
            label="Oefen deze woorden"
            accessibilityLabel="Oefen moeilijke woorden"
            haptic="impact"
            onPress={onPracticeStruggles}
            icon={<Play size={14} color={theme.onPrimary} fill={theme.onPrimary} />}
            style={styles.practiceBtn}
          />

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

              <Pill
                label={`${Math.max(1, item.lapses, item.totalReviews - item.totalCorrect)}x fout`}
                tone="primary"
                size="xs"
              />

              {(item.audioUrl || item.audioAltUrl) && (
                <BoundAudioIconButton
                  itemId={item.id}
                  onPress={() => {
                    suraytAudio.togglePronunciation(item.id, item.audioUrl, 1.0, item.audioAltUrl);
                  }}
                  variant="surface"
                  size="lg"
                  accessibilityLabel={`Beluister uitspraak van ${item.suraytLat}`}
                />
              )}
            </View>
          ))}
        </View>
      )}
    </>
  );

  if (embedded) {
    return <View style={styles.embeddedWrap}>{content}</View>;
  }

  return (
    <SurfaceCard tone="elevated" padding="md" style={styles.card}>
      {content}
    </SurfaceCard>
  );
};

const styles = StyleSheet.create({
  card: {
    ...CARD_SHADOW,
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
  practiceBtn: {
    marginBottom: 12,
  },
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
});
