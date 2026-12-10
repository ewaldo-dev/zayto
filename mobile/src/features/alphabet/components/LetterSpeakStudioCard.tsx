import React, { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ArrowLeftRight, ChevronDown, ChevronUp, Mic, Pin } from "lucide-react-native";
import * as Haptics from "expo-haptics";
import {
  AlphabetLetterItem,
  scriptSpeakingRepository,
  ScriptSpeakingStatus,
  wordRepository,
} from "../../../core/db/repositories";
import { WordRow } from "../../../db/schema";
import { useSuryoyeTheme } from "../../../theme/colors";
import { padSertoText, SURAYT_FONTS } from "../../../theme/typography";
import { ShadowRecorderControl } from "../../../components/exercises/ShadowRecorderControl";
import {
  DEFAULT_LETTER_MIN_RECORD_MS,
  DEFAULT_LETTER_NATIVE_MS,
  DEFAULT_WORD_NATIVE_MS,
  ShadowPrompt,
} from "../../quiz/model/shadowPrompt";
import { ContrastTwinHint } from "../engine/scriptLetterMeta";
import {
  ALL_SPEAK_ANCHOR_WORD_IDS,
  buildSingleLetterSpeakPrompt,
} from "../engine/scriptPronunciationMeta";

interface LetterSpeakStudioCardProps {
  letter: AlphabetLetterItem;
  allLetters: readonly AlphabetLetterItem[];
  contrastTwin: ContrastTwinHint | null;
  onSelectLetter: (letter: AlphabetLetterItem) => void;
  onSpeakingStateChanged?: () => void;
}

const STATUS_LABEL_NL: Record<ScriptSpeakingStatus, string> = {
  unspoken: "Nog niet gesproken",
  needs_practice: "Oefenen",
  confident: "Zeker",
};

/**
 * Collapsible pronunciation studio inside LetterDetailModal allowing learners to record and
 * compare any letter on demand, pin tricky letters for focus priority, or jump to a twin.
 */
export const LetterSpeakStudioCard: React.FC<LetterSpeakStudioCardProps> = ({
  letter,
  allLetters,
  contrastTwin,
  onSelectLetter,
  onSpeakingStateChanged,
}) => {
  const theme = useSuryoyeTheme();
  const [expanded, setExpanded] = useState(false);
  const [itemState, setItemState] = useState(() =>
    scriptSpeakingRepository.getItemState(letter.id)
  );

  const anchorWordMap = useMemo(() => {
    const words = wordRepository.getByIds([...ALL_SPEAK_ANCHOR_WORD_IDS]);
    const map = new Map<string, WordRow>();
    for (const w of words) map.set(w.id, w);
    return map;
  }, []);

  const speakPrompt = useMemo(
    () => buildSingleLetterSpeakPrompt(letter, anchorWordMap),
    [letter, anchorWordMap]
  );

  const shadowPrompt = useMemo<ShadowPrompt | null>(() => {
    if (!speakPrompt) return null;
    return {
      id: `studio_${speakPrompt.id}`,
      audioUrl: speakPrompt.audioUrl,
      audioAltUrl: speakPrompt.audioAltUrl,
      minRecordMs: DEFAULT_LETTER_MIN_RECORD_MS,
      nativePlaybackMs:
        speakPrompt.audioSourceKind === "letter_name"
          ? DEFAULT_LETTER_NATIVE_MS
          : DEFAULT_WORD_NATIVE_MS,
    };
  }, [speakPrompt]);

  const twinLetter = useMemo(
    () =>
      contrastTwin
        ? (allLetters.find((l) => l.orderSyriac === contrastTwin.twinOrder) ?? null)
        : null,
    [allLetters, contrastTwin]
  );

  const handleTogglePin = () => {
    Haptics.selectionAsync();
    scriptSpeakingRepository.togglePinned(letter.id);
    setItemState(scriptSpeakingRepository.getItemState(letter.id));
    onSpeakingStateChanged?.();
  };

  const handleRecordOutcome = (outcome: "confident" | "needs_practice") => {
    scriptSpeakingRepository.recordSpeakingOutcome(letter.id, outcome);
    setItemState(scriptSpeakingRepository.getItemState(letter.id));
    setExpanded(false);
    onSpeakingStateChanged?.();
  };

  if (!speakPrompt || !shadowPrompt) return null;

  const statusBg =
    itemState.status === "confident"
      ? theme.oliveSoft
      : itemState.status === "needs_practice"
        ? theme.goldSoft
        : theme.surfaceElevated;
  const statusColor =
    itemState.status === "confident"
      ? theme.olive
      : itemState.status === "needs_practice"
        ? theme.saffron
        : theme.textSecondary;

  return (
    <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <View style={styles.topRow}>
        <Pressable
          onPress={() => {
            Haptics.selectionAsync();
            setExpanded((prev) => !prev);
          }}
          accessibilityRole="button"
          accessibilityState={{ expanded }}
          style={styles.expandHeader}
        >
          <View style={[styles.micBadge, { backgroundColor: theme.primarySoft }]}>
            <Mic size={15} color={theme.primary} />
          </View>
          <View style={styles.headerTextWrap}>
            <Text style={[styles.title, { color: theme.textPrimary }]}>
              Spreek zelf in en vergelijk
            </Text>
            <View style={styles.metaRow}>
              <View style={[styles.statusPill, { backgroundColor: statusBg }]}>
                <Text style={[styles.statusText, { color: statusColor }]}>
                  {STATUS_LABEL_NL[itemState.status]}
                </Text>
              </View>
              <Text style={[styles.zoneText, { color: theme.textMuted }]}>
                {speakPrompt.articulationZoneNl}
              </Text>
            </View>
          </View>
          {expanded ? (
            <ChevronUp size={18} color={theme.textSecondary} />
          ) : (
            <ChevronDown size={18} color={theme.textSecondary} />
          )}
        </Pressable>

        <Pressable
          onPress={handleTogglePin}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityState={{ selected: itemState.pinned }}
          accessibilityLabel={
            itemState.pinned ? "Verwijder pin voor uitspraak" : "Pin voor uitspraak"
          }
          style={[
            styles.pinBtn,
            {
              backgroundColor: itemState.pinned ? theme.primarySoft : theme.surfaceElevated,
              borderColor: itemState.pinned ? theme.primary : theme.border,
            },
          ]}
        >
          <Pin size={15} color={itemState.pinned ? theme.primary : theme.textMuted} />
        </Pressable>
      </View>

      {expanded && (
        <View style={styles.studioBody}>
          <Text style={[styles.promptLabel, { color: theme.textPrimary }]}>
            {speakPrompt.audioSourceLabelNl}
          </Text>
          {speakPrompt.dutchContrastWarningNl && (
            <Text style={[styles.contrastTip, { color: theme.textSecondary }]}>
              {speakPrompt.dutchContrastWarningNl}
            </Text>
          )}

          <ShadowRecorderControl
            key={shadowPrompt.id}
            prompt={shadowPrompt}
            autoPlayNative={false}
            showSlowOption
            showPrePermissionCard
            kinestheticCheckNl={speakPrompt.kinestheticCheckNl}
            doneLabelNl="Zeker"
            needsPracticeLabelNl="Bewaar"
            encouragementHintNl="Het hoeft niet perfect. Zachtjes proberen helpt ook."
            onNeedsPractice={() => handleRecordOutcome("needs_practice")}
            onComplete={() => handleRecordOutcome("confident")}
          />

          {twinLetter && (
            <Pressable
              onPress={() => {
                Haptics.selectionAsync();
                onSelectLetter(twinLetter);
              }}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.twinJumpBtn,
                {
                  backgroundColor: theme.surfaceElevated,
                  borderColor: theme.border,
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
            >
              <ArrowLeftRight size={14} color={theme.primary} />
              <Text style={[styles.twinJumpSerto, { color: theme.primary }]}>
                {padSertoText(twinLetter.sertoIsolated)}
              </Text>
              <Text style={[styles.twinJumpText, { color: theme.textPrimary }]}>
                Vergelijk met {contrastTwin?.twinNameNl}
              </Text>
            </Pressable>
          )}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    marginBottom: 12,
    gap: 10,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  expandHeader: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 44,
  },
  micBadge: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTextWrap: { flex: 1, gap: 3 },
  title: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 13 },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  statusPill: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  statusText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 10 },
  zoneText: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 11 },
  pinBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  studioBody: {
    paddingTop: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(0,0,0,0.08)",
    gap: 10,
  },
  promptLabel: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 14,
    textAlign: "center",
  },
  contrastTip: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    lineHeight: 17,
    textAlign: "center",
  },
  twinJumpBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  twinJumpSerto: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 20,
    lineHeight: 28,
    paddingHorizontal: 4,
    includeFontPadding: true,
    writingDirection: "rtl",
  },
  twinJumpText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 12 },
});
