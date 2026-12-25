import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { triggerSelectionHaptic } from "../../../core/utils/hapticsUtils";
import { ChevronDown, ChevronUp, Mic, PenTool, Pin } from "lucide-react-native";
import { speakingProgressRepository, type SpeakingStatus } from "../../../core/db/repositories";
import { ShadowRecorderControl } from "../../../components/exercises/ShadowRecorderControl";
import type { WordRow } from "../../../db/schema";
import { suraytAudio } from "../../../engine/audio";
import { extractWordPhoneticTipNl } from "../../../engine/speakingEngine";
import type { SuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";
import { DEFAULT_WORD_MIN_RECORD_MS, DEFAULT_WORD_NATIVE_MS } from "../../quiz/model/shadowPrompt";

interface WordDetailPracticeBarProps {
  word: WordRow;
  latinDisplay: string;
  hasSerto: boolean;
  theme: SuryoyeTheme;
  onOpenWrite?: (word: WordRow) => void;
}

const STATUS_SHORT_NL: Record<SpeakingStatus, string> = {
  unspoken: "Spreek in",
  needs_practice: "Oefenen",
  confident: "Zeker",
};

/**
 * Compact 1-row action bar pairing "Schrijf" with an expandable offline "Spreek in"
 * pronunciation studio (including speaking status and pin toggle). Expands the
 * A/B ShadowRecorderControl drawer directly underneath when tapped.
 */
export const WordDetailPracticeBar: React.FC<WordDetailPracticeBarProps> = ({
  word,
  latinDisplay,
  hasSerto,
  theme,
  onOpenWrite,
}) => {
  const hasAudio = Boolean(word.audioUrl || word.audioAltUrl);
  const canWrite = hasSerto && Boolean(onOpenWrite);
  const [expanded, setExpanded] = useState(false);
  const [itemState, setItemState] = useState(() =>
    speakingProgressRepository.getItemState(word.id)
  );

  if (!canWrite && !hasAudio) return null;

  const handleTogglePin = () => {
    triggerSelectionHaptic();
    speakingProgressRepository.togglePinned(word.id, "word");
    setItemState(speakingProgressRepository.getItemState(word.id));
  };

  const handleRecordOutcome = (outcome: "confident" | "needs_practice") => {
    speakingProgressRepository.recordOutcome(word.id, "word", outcome);
    setItemState(speakingProgressRepository.getItemState(word.id));
    setExpanded(false);
  };

  const statusDotColor =
    itemState.status === "confident"
      ? theme.oliveText
      : itemState.status === "needs_practice"
        ? theme.saffronIndicator
        : null;

  return (
    <View style={styles.container}>
      <View style={styles.actionRow}>
        {canWrite && onOpenWrite && (
          <Pressable
            onPress={() => {
              triggerSelectionHaptic();
              suraytAudio.stop();
              onOpenWrite(word);
            }}
            accessibilityRole="button"
            accessibilityLabel={`Schrijf ${latinDisplay}`}
            style={({ pressed }) => [
              styles.writeBtn,
              {
                backgroundColor: theme.surface,
                borderColor: theme.primary,
                opacity: pressed ? 0.85 : 1,
              },
            ]}
          >
            <PenTool size={15} color={theme.primaryText} />
            <Text style={[styles.writeBtnText, { color: theme.primaryText }]} numberOfLines={1}>
              Schrijf
            </Text>
          </Pressable>
        )}

        {hasAudio && (
          <View style={styles.speakGroup}>
            <Pressable
              onPress={() => {
                triggerSelectionHaptic();
                setExpanded((prev) => !prev);
              }}
              accessibilityRole="button"
              accessibilityState={{ expanded }}
              accessibilityLabel="Spreek zelf in en vergelijk"
              style={({ pressed }) => [
                styles.speakBtn,
                {
                  backgroundColor: expanded ? theme.primarySoft : theme.surface,
                  borderColor: expanded ? theme.primary : theme.border,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
            >
              <Mic size={15} color={theme.primaryText} />
              <View style={styles.speakLabelWrap}>
                {statusDotColor && (
                  <View style={[styles.statusDot, { backgroundColor: statusDotColor }]} />
                )}
                <Text style={[styles.speakBtnText, { color: theme.textPrimary }]} numberOfLines={1}>
                  {STATUS_SHORT_NL[itemState.status]}
                </Text>
              </View>
              {expanded ? (
                <ChevronUp size={15} color={theme.textSecondary} />
              ) : (
                <ChevronDown size={15} color={theme.textSecondary} />
              )}
            </Pressable>

            <Pressable
              onPress={handleTogglePin}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityState={{ selected: itemState.pinned }}
              accessibilityLabel={
                itemState.pinned ? "Verwijder pin voor uitspraak" : "Pin voor uitspraak"
              }
              style={({ pressed }) => [
                styles.pinBtn,
                {
                  backgroundColor: itemState.pinned ? theme.primarySoft : theme.surface,
                  borderColor: itemState.pinned ? theme.primary : theme.border,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
            >
              <Pin size={15} color={itemState.pinned ? theme.primaryText : theme.textMuted} />
            </Pressable>
          </View>
        )}
      </View>

      {hasAudio && expanded && (
        <View
          style={[
            styles.studioDrawer,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <Text style={[styles.promptLabel, { color: theme.textPrimary }]}>
            {`Spreek "${latinDisplay}" na`}
          </Text>
          <ShadowRecorderControl
            key={`studio_word_${word.id}`}
            prompt={{
              id: `studio_word_${word.id}`,
              audioUrl: word.audioUrl,
              audioAltUrl: word.audioAltUrl,
              minRecordMs: DEFAULT_WORD_MIN_RECORD_MS,
              nativePlaybackMs: DEFAULT_WORD_NATIVE_MS,
            }}
            autoPlayNative={false}
            showSlowOption
            showPrePermissionCard
            kinestheticCheckNl={extractWordPhoneticTipNl(word.suraytLat)}
            doneLabelNl="Zeker"
            needsPracticeLabelNl="Bewaar"
            encouragementHintNl="Het hoeft niet perfect. Zachtjes proberen helpt ook."
            onNeedsPractice={() => handleRecordOutcome("needs_practice")}
            onComplete={() => handleRecordOutcome("confident")}
          />
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: 10,
  },
  actionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  writeBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    minHeight: 42,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1.5,
  },
  writeBtnText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
  },
  speakGroup: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  speakBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6,
    minHeight: 42,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  speakLabelWrap: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  speakBtnText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
    flexShrink: 1,
  },
  pinBtn: {
    width: 42,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  studioDrawer: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    gap: 10,
  },
  promptLabel: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 14,
    textAlign: "center",
  },
});
