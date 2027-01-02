import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { triggerSelectionHaptic } from "../../../core/utils/hapticsUtils";
import { ChevronDown, ChevronUp, Mic, PenTool, Pin } from "lucide-react-native";
import { SurfaceCard, SuryoyeButton } from "@suryoye-ui";
import type { SpeakingOutcome, SpeakingStatus } from "../../../core/db/repositories";
import { SpeakingStudioDrawer } from "../../../components/exercises/SpeakingStudioDrawer";
import { suraytAudio } from "../../../engine/audio";
import { extractWordPhoneticTipNl } from "../../../engine/speakingEngine";
import type { SuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";
import { DEFAULT_WORD_MIN_RECORD_MS } from "../../quiz/model/shadowPrompt";
import { useSpeakingItemState } from "../hooks/useSpeakingItemState";

export interface PracticeBarTarget {
  id: string | null;
  suraytLat: string;
  audioUrl: string | null;
  audioAltUrl: string | null;
}

interface WordDetailPracticeBarProps<T extends PracticeBarTarget> {
  word: T;
  latinDisplay: string;
  hasSerto: boolean;
  theme: SuryoyeTheme;
  onOpenWrite?: (word: T) => void;
}

const STATUS_SHORT_NL: Record<SpeakingStatus, string> = {
  unspoken: "Spreek in",
  needs_practice: "Oefenen",
  confident: "Zeker",
};

/**
 * Compact 1-row action bar pairing "Schrijf" with an expandable offline "Spreek in"
 * pronunciation studio (including speaking status and pin toggle). Expands the
 * A/B SpeakingStudioDrawer directly underneath when tapped.
 */
export function WordDetailPracticeBar<T extends PracticeBarTarget>({
  word,
  latinDisplay,
  hasSerto,
  theme,
  onOpenWrite,
}: WordDetailPracticeBarProps<T>) {
  const hasAudio = Boolean(word.id && (word.audioUrl || word.audioAltUrl));
  const canWrite = hasSerto && Boolean(onOpenWrite);
  const [expanded, setExpanded] = useState(false);
  const { itemState, togglePin, recordOutcome } = useSpeakingItemState(
    hasAudio ? word.id : null,
    "word"
  );

  if (!canWrite && !hasAudio) return null;

  const handleRecordOutcome = (outcome: SpeakingOutcome) => {
    recordOutcome(outcome);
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
          <SuryoyeButton
            label="Schrijf"
            variant="secondary"
            size="sm"
            haptic="selection"
            icon={PenTool}
            accessibilityLabel={`Schrijf ${latinDisplay}`}
            style={!hasAudio ? styles.writeBtnFull : undefined}
            onPress={() => {
              suraytAudio.stop();
              onOpenWrite(word);
            }}
          />
        )}

        {/* Local controls (ADR-020): speakBtn carries a live status dot + drawer toggle; pinBtn
            needs accessibilityState.selected while useSpeakingItemState.togglePin owns haptics. */}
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
                  borderColor: expanded ? theme.primaryIndicator : theme.border,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
            >
              <Mic size={15} color={theme.primaryText} />
              <View style={styles.speakLabelWrap}>
                {statusDotColor && (
                  <View style={[styles.statusDot, { backgroundColor: statusDotColor }]} />
                )}
                <Text style={[styles.speakBtnText, { color: theme.textPrimary }]}>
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
              onPress={togglePin}
              accessibilityRole="button"
              accessibilityState={{ selected: itemState.pinned }}
              accessibilityLabel={
                itemState.pinned ? "Verwijder pin voor uitspraak" : "Pin voor uitspraak"
              }
              style={({ pressed }) => [
                styles.pinBtn,
                {
                  backgroundColor: itemState.pinned ? theme.primarySoft : theme.surface,
                  borderColor: itemState.pinned ? theme.primaryIndicator : theme.border,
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
        <SurfaceCard tone="surface" padding="sm">
          <SpeakingStudioDrawer
            prompt={{
              id: `studio_word_${word.id}`,
              audioUrl: word.audioUrl,
              audioAltUrl: word.audioAltUrl,
              minRecordMs: DEFAULT_WORD_MIN_RECORD_MS,
            }}
            promptLabelNl={`Spreek "${latinDisplay}" na`}
            kinestheticCheckNl={extractWordPhoneticTipNl(word.suraytLat)}
            onNeedsPractice={() => handleRecordOutcome("needs_practice")}
            onComplete={() => handleRecordOutcome("confident")}
          />
        </SurfaceCard>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 10,
  },
  actionRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
  },
  writeBtnFull: {
    flex: 1,
  },
  speakGroup: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  speakBtn: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  speakLabelWrap: {
    flex: 1,
    minWidth: 0,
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
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
