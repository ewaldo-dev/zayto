import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ChevronDown, ChevronUp, Mic } from "lucide-react-native";
import { SurfaceCard } from "@suryoye-ui";
import { triggerSelectionHaptic } from "../../core/utils/hapticsUtils";
import type { ShadowPrompt } from "../../features/quiz/model/shadowPrompt";
import { useSuryoyeTheme } from "../../theme/colors";
import { SURAYT_FONTS } from "../../theme/typography";
import { SpeakingStudioDrawer } from "./SpeakingStudioDrawer";

export interface SpeakingStudioCardProps {
  shadowPrompt: ShadowPrompt;
  promptLabelNl: string;
  subtitleTagNl?: string | null;
  kinestheticCheckNl?: string | null;
  contrastTipNl?: string | null;
  footerSlot?: React.ReactNode;
}

/**
 * Collapsible offline A/B audio mirror for free practice. It never reads or saves speaking
 * progress; word detail uses WordDetailPracticeBar for that.
 */
export const SpeakingStudioCard: React.FC<SpeakingStudioCardProps> = ({
  shadowPrompt,
  promptLabelNl,
  subtitleTagNl,
  kinestheticCheckNl,
  contrastTipNl,
  footerSlot,
}) => {
  const theme = useSuryoyeTheme();
  const [expanded, setExpanded] = useState(false);
  const ChevronIcon = expanded ? ChevronUp : ChevronDown;

  return (
    <SurfaceCard tone="surface" padding="sm" style={styles.card}>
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
            Zelf uitspreken en vergelijken
          </Text>
          <Text style={[styles.zoneText, { color: theme.textMuted }]}>
            {subtitleTagNl ? `Vrijblijvend oefenen (${subtitleTagNl})` : "Vrijblijvend oefenen"}
          </Text>
        </View>
        <ChevronIcon size={18} color={theme.textSecondary} />
      </Pressable>

      {expanded && (
        <View style={[styles.studioBody, { borderTopColor: theme.border }]}>
          <SpeakingStudioDrawer
            prompt={shadowPrompt}
            promptLabelNl={promptLabelNl}
            contrastTipNl={contrastTipNl}
            kinestheticCheckNl={kinestheticCheckNl}
            onComplete={() => setExpanded(false)}
          />
          {footerSlot}
        </View>
      )}
    </SurfaceCard>
  );
};

const styles = StyleSheet.create({
  card: {
    marginBottom: 12,
    gap: 10,
  },
  expandHeader: {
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
  headerTextWrap: { flex: 1, minWidth: 0, gap: 3 },
  title: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 13 },
  zoneText: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 11 },
  studioBody: {
    paddingTop: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
});
