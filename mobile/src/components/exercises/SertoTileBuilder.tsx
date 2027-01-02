import React, { useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useSuryoyeTheme } from "../../theme/colors";
import { padSertoText, SURAYT_FONTS } from "../../theme/typography";
import { WordRow } from "../../db/schema";
import { buildSertoTileChunks, ZWJ } from "../../engine/suraytLinguistics";
import { shuffle } from "../../core/utils/arrayUtils";
import { suraytAudio } from "../../engine/audio";
import { SurfaceCard, SuryoyeButton } from "@suryoye-ui";
import { BoundAudioIconButton } from "../audio/BoundAudioIconButton";
import { BuilderBackspaceButton, BuilderKeycap } from "./ExerciseBuilderPrimitives";

interface TileItem {
  idx: number;
  raw: string;
  display: string;
}

interface SertoTileBuilderProps {
  word: WordRow;
  /** Small line under the prompt, such as the number and gender of a form. */
  promptDetailNl?: string;
  disabled: boolean;
  onSubmit: (isCorrect: boolean, assembledSerto?: string) => void;
  /** In their joined shape, like the real tiles. */
  extraDistractorTiles?: string[];
  examMode?: boolean;
}

export const SertoTileBuilder: React.FC<SertoTileBuilderProps> = ({
  word,
  promptDetailNl,
  disabled,
  onSubmit,
  extraDistractorTiles,
  examMode = false,
}) => {
  const theme = useSuryoyeTheme();

  const targetChunks = useMemo(() => buildSertoTileChunks(word.suraytSerto), [word.suraytSerto]);

  const distractorKey = (extraDistractorTiles ?? []).join("\u0000");

  const shuffledTiles = useMemo(() => {
    const baseItems: TileItem[] = targetChunks.map((chunk, idx) => ({
      idx,
      raw: chunk.raw,
      display: chunk.display,
    }));
    const distractors: string[] = distractorKey ? distractorKey.split("\u0000") : [];
    const distractorItems: TileItem[] = distractors.map((display, offset) => ({
      idx: targetChunks.length + offset,
      raw: display.split(ZWJ).join(""),
      display,
    }));
    return shuffle([...baseItems, ...distractorItems]);
  }, [targetChunks, distractorKey]);

  const [picked, setPicked] = useState<TileItem[]>([]);
  const [prevWordId, setPrevWordId] = useState(word.id);

  if (prevWordId !== word.id) {
    setPrevWordId(word.id);
    setPicked([]);
  }

  const pickedIds = useMemo(() => new Set(picked.map((p) => p.idx)), [picked]);
  const assembledSerto = picked.map((p) => p.raw).join("");
  const canCheck = picked.length > 0;

  const handlePickTile = (tile: TileItem) => {
    if (disabled || pickedIds.has(tile.idx)) return;
    setPicked((prev) => [...prev, tile]);
  };

  const handleBackspace = () => {
    if (disabled || picked.length === 0) return;
    setPicked((prev) => prev.slice(0, -1));
  };

  const handleCheck = () => {
    if (disabled || !canCheck) return;
    const expected = targetChunks.map((c) => c.raw).join("");
    onSubmit(assembledSerto === expected, assembledSerto);
  };

  return (
    <View style={styles.wrapper}>
      {/* Unified card: target word + counter + audio + auto-scaling RTL assembly bar */}
      <SurfaceCard tone="elevated" padding="md" style={styles.unifiedCard}>
        <View style={styles.targetRow}>
          <View style={styles.targetLabels}>
            <Text selectable={false} style={[styles.targetNl, { color: theme.textPrimary }]}>
              {word.translationNl}
            </Text>
            {promptDetailNl && (
              <Text
                selectable={false}
                style={[styles.targetDetail, { color: theme.textSecondary }]}
              >
                {promptDetailNl}
              </Text>
            )}
          </View>
          {!examMode && (
            <View style={styles.targetRight}>
              <Text style={[styles.slotCounter, { color: theme.textMuted }]}>
                {picked.length}/{targetChunks.length}
              </Text>
              {(word.audioUrl || word.audioAltUrl) && (
                <BoundAudioIconButton
                  itemId={word.id}
                  size="lg"
                  variant="soft"
                  accessibilityLabel="Beluister uitspraak"
                  onPress={() =>
                    suraytAudio.togglePronunciation(word.id, word.audioUrl, 1.0, word.audioAltUrl)
                  }
                />
              )}
            </View>
          )}
        </View>

        <SurfaceCard
          testID="serto-assembly-bar"
          tone="surface"
          padding="sm"
          style={styles.assemblyBar}
        >
          {assembledSerto ? (
            <Text
              selectable={false}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.62}
              style={[styles.previewSerto, { color: theme.textPrimary }]}
            >
              {padSertoText(assembledSerto)}
            </Text>
          ) : examMode ? (
            <Text selectable={false} style={[styles.examPlaceholder, { color: theme.textMuted }]}>
              Tik op de juiste Serto-tegels...
            </Text>
          ) : (
            <View testID="serto-slots-row" style={styles.slotsRow}>
              {targetChunks.map((_, slotIdx) => (
                <View
                  key={slotIdx}
                  style={[styles.emptySlot, { borderBottomColor: theme.textMuted }]}
                />
              ))}
            </View>
          )}

          <BuilderBackspaceButton
            testID="serto-backspace-btn"
            accessibilityLabel="Laatste tegel verwijderen"
            hidden={picked.length === 0 || disabled}
            onPress={handleBackspace}
          />
        </SurfaceCard>
      </SurfaceCard>

      {/* Spacious non-clipping tactile keycap tiles (2-3 letter chunks for longer words) */}
      <View testID="serto-tiles-grid" style={styles.tilesGrid}>
        {shuffledTiles.map((tile) => {
          const used = pickedIds.has(tile.idx);
          return (
            <BuilderKeycap
              key={tile.idx}
              testID={`serto-tile-${tile.idx}`}
              accessibilityLabel={tile.display}
              used={used}
              disabled={disabled}
              onPress={() => handlePickTile(tile)}
              style={styles.tileKeycap}
            >
              <Text selectable={false} style={[styles.tileGlyph, { color: theme.textPrimary }]}>
                {padSertoText(tile.display)}
              </Text>
            </BuilderKeycap>
          );
        })}
      </View>

      {!disabled && (
        <SuryoyeButton
          testID="serto-check-btn"
          label="Controleer"
          disabled={!canCheck}
          onPress={handleCheck}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    width: "100%",
  },
  unifiedCard: {
    marginBottom: 22,
  },
  targetRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  targetLabels: {
    flex: 1,
    minWidth: 0,
    paddingRight: 10,
  },
  targetNl: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 22,
    lineHeight: 31,
    includeFontPadding: true,
  },
  targetDetail: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 14,
    lineHeight: 20,
  },
  targetRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  slotCounter: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
  },
  assemblyBar: {
    minHeight: 88,
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  previewSerto: {
    fontFamily: "NotoSansSyriacWestern-Regular",
    fontSize: 42,
    lineHeight: 66,
    writingDirection: "rtl",
    textAlign: "center",
    includeFontPadding: true,
    paddingTop: 4,
    paddingBottom: 4,
    paddingHorizontal: 12,
    flex: 1,
  },
  slotsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 14,
    flex: 1,
  },
  emptySlot: {
    width: 34,
    height: 28,
    borderBottomWidth: 2,
    opacity: 0.45,
  },
  examPlaceholder: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 14,
  },
  tilesGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 12,
    marginBottom: 24,
  },
  tileKeycap: {
    minWidth: 92,
    minHeight: 80,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  tileGlyph: {
    fontFamily: "NotoSansSyriacWestern-Regular",
    fontSize: 36,
    lineHeight: 62,
    writingDirection: "rtl",
    textAlign: "center",
    includeFontPadding: true,
    paddingTop: 4,
    paddingBottom: 4,
    paddingHorizontal: 10,
    flexShrink: 0,
  },
});
