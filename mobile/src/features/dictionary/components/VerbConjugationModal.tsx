import React, { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { BoundAudioIconButton } from "../../../components/audio/BoundAudioIconButton";
import { BottomSheet, SectionHeader, SheetHeader, SurfaceCard } from "@suryoye-ui";
import { VerbConjugationRow, WordRow } from "../../../db/schema";
import { suraytAudio } from "../../../engine/audio";
import { useSuryoyeTheme } from "../../../theme/colors";
import { padSertoText, SURAYT_FONTS } from "../../../theme/typography";

interface VerbConjugationModalProps {
  word: WordRow | null;
  conjugations: VerbConjugationRow[];
  onClose: () => void;
}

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
      scrollHint
      scrollResetKey={word.id}
      maxHeight="84%"
      scrollContentContainerStyle={styles.body}
      header={
        <SheetHeader
          title={word.suraytLat}
          subtitle={word.translationNl}
          closeVariant="plain"
          onClose={onClose}
          trailing={
            hasAudio ? (
              <BoundAudioIconButton
                itemId={word.id}
                onPress={() => {
                  suraytAudio.togglePronunciation(word.id, word.audioUrl, 1.0, word.audioAltUrl);
                }}
                accessibilityLabel="Beluister werkwoord"
              />
            ) : undefined
          }
        />
      }
    >
      {groupedByTense.map(([tense, rows]) => (
        <View key={tense} style={styles.tenseBlock}>
          <SectionHeader variant="kicker" title={tense} />
          <SurfaceCard tone="surface" padding="none">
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
          </SurfaceCard>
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
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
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
    minWidth: 0,
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 14,
  },
  sertoCol: {
    flexShrink: 1,
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 21,
    lineHeight: 34,
    paddingHorizontal: 6,
    includeFontPadding: true,
    writingDirection: "rtl",
  },
});
