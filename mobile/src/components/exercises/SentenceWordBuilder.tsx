import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Delete, MoveLeft, MoveRight, Volume2 } from "lucide-react-native";
import * as Haptics from "expo-haptics";
import { useSuryoyeTheme } from "../../theme/colors";
import { padSertoText } from "../../theme/typography";
import { SentenceRow } from "../../db/schema";
import { cleanSertoDisplay } from "../../engine/suraytLinguistics";
import { SentenceBuildChip, SentenceBuildPayload } from "../../engine/sentenceBuildBuilder";
import { ScriptDisplayMode, useAppStore } from "../../store/useAppStore";
import { DualScriptText } from "../typography/DualScriptText";

export interface SentenceBuildDirectionConfig {
  isRtl: boolean;
  flexDirection: "row-reverse" | "row";
  emptyPlaceholderNl: string;
}

/**
 * Resolves the interactive layout direction for Block D2 (`sentence_build`).
 * Both `dual` (currently always `serto_first`) and `serto_only` build right-to-left;
 * only `latin_only` is LTR. If `latin_first` becomes configurable within `dual`,
 * include `scriptPriority` here as well.
 */
export function resolveSentenceBuildDirection(
  scriptMode: ScriptDisplayMode
): SentenceBuildDirectionConfig {
  const isRtl = scriptMode !== "latin_only";
  return {
    isRtl,
    flexDirection: isRtl ? "row-reverse" : "row",
    emptyPlaceholderNl: isRtl
      ? "Tik de blokken aan (rechts naar links)"
      : "Tik de blokken aan (links naar rechts)",
  };
}

interface SentenceWordBuilderProps {
  sentence: SentenceRow;
  payload: SentenceBuildPayload;
  picked: readonly SentenceBuildChip[];
  contextLabel?: string;
  disabled: boolean;
  onPlayHintAudio: () => void;
  onPickChip: (chip: SentenceBuildChip) => void;
  onRemoveChip: (chipId: string) => void;
  onBackspace: () => void;
}

export const SentenceWordBuilder: React.FC<SentenceWordBuilderProps> = ({
  sentence,
  payload,
  picked,
  contextLabel = "Bouw de zin",
  disabled,
  onPlayHintAudio,
  onPickChip,
  onRemoveChip,
  onBackspace,
}) => {
  const theme = useSuryoyeTheme();
  const scriptMode = useAppStore((s) => s.scriptMode);
  const isSertoOnly = scriptMode === "serto_only";
  const isLatinOnly = scriptMode === "latin_only";
  const direction = resolveSentenceBuildDirection(scriptMode);
  const directionStyle = direction.isRtl ? styles.rowReverse : styles.rowLtr;

  const pickedIdSet = new Set(picked.map((c) => c.id));
  const targetCount = payload.targetChunks.length;

  const renderChipContent = (chip: SentenceBuildChip, compact = false) => {
    if (isSertoOnly) {
      return (
        <Text
          selectable={false}
          style={[compact ? styles.placedSerto : styles.chipSerto, { color: theme.textPrimary }]}
        >
          {padSertoText(cleanSertoDisplay(chip.serto))}
        </Text>
      );
    }
    if (isLatinOnly) {
      return (
        <Text
          selectable={false}
          style={[
            compact ? styles.placedLatinOnly : styles.chipLatinOnly,
            { color: theme.textPrimary },
          ]}
        >
          {chip.latin}
        </Text>
      );
    }
    return (
      <DualScriptText
        serto={chip.serto}
        latin={chip.latin}
        forceMode="dual"
        variant={compact ? "sm" : "md"}
        align="center"
      />
    );
  };

  return (
    <View style={styles.wrapper}>
      <View
        style={[styles.contextBadge, { backgroundColor: theme.surface, borderColor: theme.border }]}
      >
        <Text style={[styles.contextBadgeText, { color: theme.textSecondary }]}>
          {contextLabel}
        </Text>
      </View>

      <View
        style={[
          styles.promptCard,
          { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
        ]}
      >
        <Text selectable={false} style={[styles.targetNl, { color: theme.textPrimary }]}>
          {sentence.translationNl}
        </Text>

        <View style={styles.metaRow}>
          <Text style={[styles.slotCounter, { color: theme.textMuted }]}>
            {picked.length} / {targetCount}
          </Text>

          {Boolean(sentence.audioUrl) && (
            <Pressable
              onPress={onPlayHintAudio}
              accessibilityRole="button"
              accessibilityLabel="Luister als hint"
              style={({ pressed }) => [
                styles.audioHintPill,
                { backgroundColor: theme.primarySoft, opacity: pressed ? 0.75 : 1 },
              ]}
            >
              <Volume2 size={15} color={theme.primaryText} />
              <Text style={[styles.audioHintText, { color: theme.primaryText }]}>
                Luister als hint
              </Text>
            </Pressable>
          )}
        </View>

        <View
          testID="sentence-assembly-box"
          style={[
            styles.assemblyBox,
            directionStyle,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          {picked.length === 0 ? (
            <View testID="sentence-placeholder-row" style={styles.placeholderRow}>
              {direction.isRtl ? (
                <MoveLeft size={14} color={theme.textMuted} />
              ) : (
                <MoveRight size={14} color={theme.textMuted} />
              )}
              <Text selectable={false} style={[styles.placeholderText, { color: theme.textMuted }]}>
                {direction.emptyPlaceholderNl}
              </Text>
            </View>
          ) : (
            <View testID="sentence-assembly-chips" style={[styles.assemblyChips, directionStyle]}>
              {picked.map((chip) => (
                <Pressable
                  key={chip.id}
                  testID={`sentence-placed-chip-${chip.id}`}
                  disabled={disabled}
                  onPress={() => {
                    Haptics.selectionAsync();
                    onRemoveChip(chip.id);
                  }}
                  style={({ pressed }) => [
                    styles.placedChip,
                    {
                      backgroundColor: theme.surfaceElevated,
                      borderColor: theme.primary,
                      opacity: pressed ? 0.8 : 1,
                    },
                  ]}
                >
                  {renderChipContent(chip, true)}
                </Pressable>
              ))}
            </View>
          )}

          {picked.length > 0 && !disabled && (
            <Pressable
              testID="sentence-backspace-btn"
              onPress={() => {
                Haptics.selectionAsync();
                onBackspace();
              }}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Laatste blok verwijderen"
              style={styles.backspaceBtn}
            >
              <Delete size={18} color={theme.textSecondary} />
            </Pressable>
          )}
        </View>
      </View>

      <View testID="sentence-bank-grid" style={[styles.bankGrid, directionStyle]}>
        {payload.bankChips.map((chip) => {
          const used = pickedIdSet.has(chip.id);
          const atCapacity = picked.length >= targetCount;
          const isDisabled = disabled || used || atCapacity;
          return (
            <Pressable
              key={chip.id}
              testID={`sentence-bank-chip-${chip.id}`}
              disabled={isDisabled}
              onPress={() => {
                Haptics.selectionAsync();
                onPickChip(chip);
              }}
              style={({ pressed }) => [
                styles.bankChip,
                {
                  backgroundColor: used ? theme.surface : theme.surfaceElevated,
                  borderColor: theme.border,
                  opacity: used ? 0.25 : atCapacity && !disabled ? 0.55 : pressed ? 0.8 : 1,
                  transform: [{ translateY: pressed && !isDisabled ? 2 : 0 }],
                },
              ]}
            >
              {renderChipContent(chip, false)}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    width: "100%",
  },
  contextBadge: {
    alignSelf: "center",
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    marginBottom: 10,
  },
  contextBadgeText: {
    fontFamily: "NotoSans-Bold",
    fontSize: 12,
  },
  promptCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    marginBottom: 16,
  },
  targetNl: {
    fontFamily: "NotoSans-Bold",
    fontSize: 18,
    lineHeight: 26,
    marginBottom: 10,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
    gap: 10,
  },
  slotCounter: {
    fontFamily: "NotoSans-Bold",
    fontSize: 12,
  },
  audioHintPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  audioHintText: {
    fontFamily: "NotoSans-Bold",
    fontSize: 12,
  },
  assemblyBox: {
    minHeight: 74,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  assemblyChips: {
    flex: 1,
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
  },
  rowLtr: {
    flexDirection: "row",
  },
  rowReverse: {
    flexDirection: "row-reverse",
  },
  placeholderRow: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  placeholderText: {
    fontFamily: "NotoSans-Regular",
    fontSize: 13,
    textAlign: "center",
  },
  placedChip: {
    borderRadius: 12,
    borderWidth: 1.5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  backspaceBtn: {
    padding: 6,
  },
  bankGrid: {
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 10,
    paddingBottom: 8,
  },
  bankChip: {
    minWidth: 68,
    minHeight: 54,
    borderRadius: 14,
    borderWidth: 1,
    borderBottomWidth: 3,
    paddingHorizontal: 14,
    paddingVertical: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  chipSerto: {
    fontFamily: "NotoSansSyriacWestern-Regular",
    fontSize: 28,
    lineHeight: 44,
    writingDirection: "rtl",
    textAlign: "center",
    includeFontPadding: true,
    paddingHorizontal: 4,
  },
  placedSerto: {
    fontFamily: "NotoSansSyriacWestern-Regular",
    fontSize: 24,
    lineHeight: 38,
    writingDirection: "rtl",
    textAlign: "center",
    includeFontPadding: true,
    paddingHorizontal: 3,
  },
  chipLatinOnly: {
    fontFamily: "NotoSans-Bold",
    fontSize: 15,
    textAlign: "center",
  },
  placedLatinOnly: {
    fontFamily: "NotoSans-Bold",
    fontSize: 14,
    textAlign: "center",
  },
});
