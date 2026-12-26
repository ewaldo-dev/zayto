import React, { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { AudioIconButton } from "../../../components/suryoye-ui/AudioIconButton";
import { BottomSheet } from "../../../components/suryoye-ui/BottomSheet";
import { SheetHeader } from "../../../components/suryoye-ui/SheetHeader";
import { VerbConjugationRow, WordRow } from "../../../db/schema";
import { suraytAudio } from "../../../engine/audio";
import { useAudioPlaybackState } from "../../../engine/useAudioPlaybackState";
import { useSuryoyeTheme } from "../../../theme/colors";
import { padSertoText, SURAYT_FONTS } from "../../../theme/typography";

interface VerbConjugationModalProps {
  word: WordRow | null;
  conjugations: VerbConjugationRow[];
  onClose: () => void;
}

const VerbAudioButton: React.FC<{ word: WordRow }> = ({ word }) => {
  const audioState = useAudioPlaybackState();
  const isPlaying = audioState.activeItemId === word.id && audioState.status === "playing";
  const isLoading = audioState.activeItemId === word.id && audioState.status === "loading";

  return (
    <AudioIconButton
      onPress={() => {
        suraytAudio.togglePronunciation(word.id, word.audioUrl, 1.0, word.audioAltUrl);
      }}
      playing={isPlaying}
      loading={isLoading}
      accessibilityLabel={isPlaying ? "Stop audio" : "Beluister werkwoord"}
    />
  );
};

/**
 * Bottom-sheet modal displaying Surcofo verb conjugation tables grouped by tense.
 */
export const VerbConjugationModal: React.FC<VerbConjugationModalProps> = ({
  word,
  conjugations,
  onClose,
}) => {
  const theme = useSuryoyeTheme();

  const groupedByTense = useMemo(() => {
    const map = new Map<string, VerbConjugationRow[]>();
    for (const row of conjugations) {
      const existing = map.get(row.tense) ?? [];
      existing.push(row);
      map.set(row.tense, existing);
    }
    return Array.from(map.entries());
  }, [conjugations]);

  if (!word) return null;

  const hasAudio = Boolean(word.audioUrl || word.audioAltUrl);

  return (
    <BottomSheet
      visible
      onClose={onClose}
      scrollable
      maxHeight="84%"
      minBottomPadding={24}
      scrollContentContainerStyle={styles.body}
      header={
        <SheetHeader
          title={word.suraytLat}
          subtitle={word.translationNl}
          closeVariant="plain"
          onClose={onClose}
          trailing={hasAudio ? <VerbAudioButton word={word} /> : undefined}
        />
      }
    >
      {groupedByTense.map(([tense, rows]) => (
        <View key={tense} style={styles.tenseBlock}>
          <Text style={[styles.tenseTitle, { color: theme.primaryText }]}>
            {tense.toUpperCase()}
          </Text>
          <View
            style={[
              styles.tableCard,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            {rows.map((r, idx) => (
              <View
                key={`${tense}_${r.person}_${idx}`}
                style={[
                  styles.row,
                  idx < rows.length - 1 && {
                    borderBottomColor: theme.border,
                    borderBottomWidth: StyleSheet.hairlineWidth,
                  },
                ]}
              >
                <Text style={[styles.personCol, { color: theme.textMuted }]}>{r.person}</Text>
                <Text style={[styles.latCol, { color: theme.textPrimary }]}>{r.suraytLat}</Text>
                <Text style={[styles.sertoCol, { color: theme.textPrimary }]}>
                  {padSertoText(r.suraytSerto)}
                </Text>
              </View>
            ))}
          </View>
        </View>
      ))}
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  body: {
    gap: 14,
  },
  tenseBlock: {
    gap: 6,
  },
  tenseTitle: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11,
    letterSpacing: 0.8,
  },
  tableCard: {
    borderRadius: 14,
    borderWidth: 1,
    overflow: "hidden",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
  },
  personCol: {
    width: 58,
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
  },
  latCol: {
    flex: 1,
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 14,
  },
  sertoCol: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 21,
    lineHeight: 34,
    paddingHorizontal: 6,
    includeFontPadding: true,
    writingDirection: "rtl",
  },
});
