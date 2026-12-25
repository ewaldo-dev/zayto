import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ChevronDown, ChevronUp, Mic, Pin } from "lucide-react-native";
import { triggerSelectionHaptic } from "../../core/utils/hapticsUtils";
import {
  SpeakingItemKind,
  speakingProgressRepository,
  SpeakingStatus,
} from "../../core/db/repositories";
import { useSuryoyeTheme } from "../../theme/colors";
import { SURAYT_FONTS } from "../../theme/typography";
import { ShadowPrompt } from "../../features/quiz/model/shadowPrompt";
import { ShadowRecorderControl } from "./ShadowRecorderControl";

export interface SpeakingStudioCardProps {
  itemId: string;
  itemKind: SpeakingItemKind;
  shadowPrompt: ShadowPrompt;
  promptLabelNl: string;
  subtitleTagNl?: string | null;
  kinestheticCheckNl?: string | null;
  contrastTipNl?: string | null;
  mode?: "practice" | "reference";
  footerSlot?: React.ReactNode;
  onSpeakingStateChanged?: () => void;
}

const STATUS_LABEL_NL: Record<SpeakingStatus, string> = {
  unspoken: "Nog niet gesproken",
  needs_practice: "Oefenen",
  confident: "Zeker",
};

/**
 * Reusable collapsible offline A/B pronunciation studio.
 * - "practice" mode (default, used by WordDetailModal): shows persisted speaking status and Pin.
 * - "reference" mode (used by Alphabet Reference): neutral, status-free A/B audio mirror without
 *   performance pressure or a separate speaking Pin button.
 */
export const SpeakingStudioCard: React.FC<SpeakingStudioCardProps> = ({
  itemId,
  itemKind,
  shadowPrompt,
  promptLabelNl,
  subtitleTagNl,
  kinestheticCheckNl,
  contrastTipNl,
  mode = "practice",
  footerSlot,
  onSpeakingStateChanged,
}) => {
  const theme = useSuryoyeTheme();
  const isReferenceMode = mode === "reference";
  const [expanded, setExpanded] = useState(false);
  const [itemState, setItemState] = useState(() => speakingProgressRepository.getItemState(itemId));

  const handleTogglePin = () => {
    triggerSelectionHaptic();
    speakingProgressRepository.togglePinned(itemId, itemKind);
    setItemState(speakingProgressRepository.getItemState(itemId));
    onSpeakingStateChanged?.();
  };

  const handleRecordOutcome = (outcome: "confident" | "needs_practice") => {
    speakingProgressRepository.recordOutcome(itemId, itemKind, outcome);
    setItemState(speakingProgressRepository.getItemState(itemId));
    setExpanded(false);
    onSpeakingStateChanged?.();
  };

  const statusBg =
    itemState.status === "confident"
      ? theme.oliveSoft
      : itemState.status === "needs_practice"
        ? theme.goldSoft
        : theme.surfaceElevated;
  const statusColor =
    itemState.status === "confident"
      ? theme.oliveText
      : itemState.status === "needs_practice"
        ? theme.saffronText
        : theme.textSecondary;

  return (
    <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <View style={styles.topRow}>
        <Pressable
          onPress={() => {
            triggerSelectionHaptic();
            setExpanded((prev) => !prev);
          }}
          accessibilityRole="button"
          accessibilityState={{ expanded }}
          style={styles.expandHeader}
        >
          <View style={[styles.micBadge, { backgroundColor: theme.primarySoft }]}>
            <Mic size={15} color={theme.primaryText} />
          </View>
          <View style={styles.headerTextWrap}>
            <Text style={[styles.title, { color: theme.textPrimary }]}>
              {isReferenceMode ? "Zelf uitspreken en vergelijken" : "Spreek zelf in en vergelijk"}
            </Text>
            <View style={styles.metaRow}>
              {isReferenceMode ? (
                <Text style={[styles.zoneText, { color: theme.textMuted }]} numberOfLines={1}>
                  {subtitleTagNl
                    ? `Vrijblijvend oefenen (${subtitleTagNl})`
                    : "Vrijblijvend oefenen"}
                </Text>
              ) : (
                <>
                  <View style={[styles.statusPill, { backgroundColor: statusBg }]}>
                    <Text style={[styles.statusText, { color: statusColor }]}>
                      {STATUS_LABEL_NL[itemState.status]}
                    </Text>
                  </View>
                  {subtitleTagNl ? (
                    <Text style={[styles.zoneText, { color: theme.textMuted }]} numberOfLines={1}>
                      {subtitleTagNl}
                    </Text>
                  ) : null}
                </>
              )}
            </View>
          </View>
          {expanded ? (
            <ChevronUp size={18} color={theme.textSecondary} />
          ) : (
            <ChevronDown size={18} color={theme.textSecondary} />
          )}
        </Pressable>

        {!isReferenceMode && (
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
            <Pin size={15} color={itemState.pinned ? theme.primaryText : theme.textMuted} />
          </Pressable>
        )}
      </View>

      {expanded && (
        <View style={styles.studioBody}>
          <Text style={[styles.promptLabel, { color: theme.textPrimary }]}>{promptLabelNl}</Text>
          {contrastTipNl ? (
            <Text style={[styles.contrastTip, { color: theme.textSecondary }]}>
              {contrastTipNl}
            </Text>
          ) : null}

          <ShadowRecorderControl
            key={shadowPrompt.id}
            prompt={shadowPrompt}
            autoPlayNative={false}
            showSlowOption
            showPrePermissionCard
            kinestheticCheckNl={kinestheticCheckNl ?? null}
            doneLabelNl={isReferenceMode ? "Klaar" : "Zeker"}
            needsPracticeLabelNl={isReferenceMode ? undefined : "Bewaar"}
            encouragementHintNl="Het hoeft niet perfect. Zachtjes proberen helpt ook."
            onNeedsPractice={
              isReferenceMode ? undefined : () => handleRecordOutcome("needs_practice")
            }
            onComplete={
              isReferenceMode ? () => setExpanded(false) : () => handleRecordOutcome("confident")
            }
          />

          {footerSlot}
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
  zoneText: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 11, flexShrink: 1 },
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
});
