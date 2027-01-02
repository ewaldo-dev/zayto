import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ChevronRight } from "lucide-react-native";
import { Pill } from "@suryoye-ui";
import { triggerSelectionHaptic } from "@/core/utils/hapticsUtils";
import { suraytAudio } from "@/engine/audio";
import { useAudioItemPlaybackStatus } from "@/engine/useAudioPlaybackState";
import type { SuryoyeTheme } from "@/theme/colors";
import { getSertoTextStyle, SURAYT_FONTS } from "@/theme/typography";
import { BoundAudioIconButton } from "./BoundAudioIconButton";

export interface SentenceHighlightSegment {
  text: string;
  highlighted: boolean;
}

const ROW_SERTO_STYLE = getSertoTextStyle("sm", false);

export interface HighlightedSentenceRowProps {
  sertoSegments: SentenceHighlightSegment[];
  latinSegments: SentenceHighlightSegment[];
  translationNl: string;
  audioItemId: string;
  audioUrl: string | null;
  audioAltUrl?: string | null;
  audioAccessibilityLabel: string;
  theme: SuryoyeTheme;
  badgeLabel?: string;
  statusDotColor?: string | null;
  onPressRow?: () => void;
  rowAccessibilityLabel?: string;
}

/**
 * Shared example-sentence row with highlighted Serto/Latin segments, Dutch translation,
 * optional status dot/badge/press action, isolated audio playback button, and inline audio error.
 */
export const HighlightedSentenceRow: React.FC<HighlightedSentenceRowProps> = ({
  sertoSegments,
  latinSegments,
  translationNl,
  audioItemId,
  audioUrl,
  audioAltUrl,
  audioAccessibilityLabel,
  theme,
  badgeLabel,
  statusDotColor,
  onPressRow,
  rowAccessibilityLabel,
}) => {
  const hasAudio = Boolean(audioUrl || audioAltUrl);
  const itemAudioStatus = useAudioItemPlaybackStatus(hasAudio ? audioItemId : null);
  const hasError = itemAudioStatus === "error";

  const textBody = (
    <View style={styles.textWrap}>
      {badgeLabel && (
        <View style={styles.badgeRow}>
          <Pill size="xs" tone="neutral" bordered label={badgeLabel} />
        </View>
      )}

      {sertoSegments.length > 0 && (
        <Text style={[ROW_SERTO_STYLE, styles.sertoText, { color: theme.textPrimary }]}>
          {sertoSegments.map((seg, idx) =>
            seg.highlighted ? (
              <Text
                key={idx}
                style={{
                  fontFamily: SURAYT_FONTS.sertoRegular,
                  color: theme.primaryText,
                  backgroundColor: theme.primarySoft,
                }}
              >
                {seg.text}
              </Text>
            ) : (
              <Text key={idx} style={{ fontFamily: SURAYT_FONTS.sertoRegular }}>
                {seg.text}
              </Text>
            )
          )}
        </Text>
      )}

      <Text style={[styles.latinText, { color: theme.textSecondary }]}>
        {latinSegments.map((seg, idx) =>
          seg.highlighted ? (
            <Text
              key={idx}
              style={[
                styles.latinHighlight,
                { color: theme.primaryText, backgroundColor: theme.primarySoft },
              ]}
            >
              {seg.text}
            </Text>
          ) : (
            <Text key={idx}>{seg.text}</Text>
          )
        )}
      </Text>

      <View style={styles.nlRow}>
        {statusDotColor && <View style={[styles.statusDot, { backgroundColor: statusDotColor }]} />}
        <Text style={[styles.nlText, { color: theme.textPrimary }]}>{translationNl}</Text>
      </View>

      {hasError && (
        <Text style={[styles.audioErrorText, { color: theme.terracottaText }]}>
          Audio niet beschikbaar
        </Text>
      )}
    </View>
  );

  const actionsCol = (
    <View style={styles.actionsCol}>
      {hasAudio && (
        <BoundAudioIconButton
          itemId={audioItemId}
          onPress={() => {
            suraytAudio.togglePronunciation(audioItemId, audioUrl, 1.0, audioAltUrl);
          }}
          variant="elevated"
          size="sm"
          accessibilityLabel={audioAccessibilityLabel}
          stopAccessibilityLabel="Stop audio"
        />
      )}
      {onPressRow && <ChevronRight size={15} color={theme.textMuted} />}
    </View>
  );

  if (onPressRow) {
    return (
      <View style={styles.row}>
        <Pressable
          onPress={() => {
            triggerSelectionHaptic();
            suraytAudio.stop();
            onPressRow();
          }}
          accessibilityRole="button"
          accessibilityLabel={rowAccessibilityLabel}
          style={({ pressed }) => [styles.rowTapArea, { opacity: pressed ? 0.8 : 1 }]}
        >
          {textBody}
        </Pressable>
        {actionsCol}
      </View>
    );
  }

  return (
    <View style={styles.row}>
      {textBody}
      {actionsCol}
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  rowTapArea: {
    flex: 1,
    minWidth: 0,
  },
  textWrap: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  badgeRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  sertoText: {
    alignSelf: "stretch",
    textAlign: "right",
  },
  latinText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    lineHeight: 18,
  },
  latinHighlight: {
    fontFamily: SURAYT_FONTS.latinBold,
  },
  nlRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 6,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginTop: 6,
  },
  nlText: {
    flex: 1,
    minWidth: 0,
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
    lineHeight: 19,
  },
  audioErrorText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 11,
    marginTop: 2,
  },
  actionsCol: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
});
