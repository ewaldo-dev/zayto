import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ArrowRight, Check, Mic, RotateCcw, Volume2 } from "lucide-react-native";
import * as Haptics from "expo-haptics";
import { useSuryoyeTheme } from "../../theme/colors";
import { SURAYT_FONTS } from "../../theme/typography";
import { PlaybackPhase } from "../../features/quiz/hooks/useShadowRecorder";

interface ShadowComparePanelProps {
  playbackPhase: PlaybackPhase;
  kinestheticCheckNl?: string | null;
  doneLabelNl: string;
  needsPracticeLabelNl?: string;
  onPlayNative: () => void;
  onReplayComparison: () => void;
  onRetry: () => void;
  onNeedsPractice?: () => void;
  onComplete: () => void;
}

/**
 * Post-recording A/B comparison bar (Native -> User), 1-line articulation check,
 * and Retry / Done (plus optional Needs Practice) actions for offline shadowing exercises.
 */
export const ShadowComparePanel: React.FC<ShadowComparePanelProps> = ({
  playbackPhase,
  kinestheticCheckNl,
  doneLabelNl,
  needsPracticeLabelNl = "Nog even oefenen",
  onPlayNative,
  onReplayComparison,
  onRetry,
  onNeedsPractice,
  onComplete,
}) => {
  const theme = useSuryoyeTheme();

  return (
    <View style={styles.evalStage}>
      <View style={styles.abCompareRow}>
        <Pressable
          onPress={onPlayNative}
          accessibilityRole="button"
          accessibilityLabel="Speel alleen native uitspraak af"
          style={[
            styles.abPill,
            {
              backgroundColor: playbackPhase === "native" ? theme.primary : theme.surface,
              borderColor: playbackPhase === "native" ? theme.primary : theme.border,
            },
          ]}
        >
          <Volume2 size={15} color={playbackPhase === "native" ? "#FFFFFF" : theme.textPrimary} />
          <Text
            style={[
              styles.audioPillText,
              { color: playbackPhase === "native" ? "#FFFFFF" : theme.textPrimary },
            ]}
          >
            1. Native
          </Text>
        </Pressable>

        <ArrowRight size={14} color={theme.textMuted} />

        <Pressable
          onPress={onReplayComparison}
          accessibilityRole="button"
          accessibilityLabel="Vergelijk native en jouw stem opnieuw"
          style={[
            styles.abPill,
            {
              backgroundColor: playbackPhase === "user" ? theme.olive : theme.oliveSoft,
              borderColor: theme.olive,
            },
          ]}
        >
          <Mic size={15} color={playbackPhase === "user" ? "#FFFFFF" : theme.olive} />
          <Text
            style={[
              styles.audioPillText,
              { color: playbackPhase === "user" ? "#FFFFFF" : theme.olive },
            ]}
          >
            2. Jouw stem
          </Text>
        </Pressable>
      </View>

      <Text style={[styles.compareHint, { color: theme.textMuted }]}>
        Tik op Jouw stem om opnieuw te vergelijken
      </Text>

      {kinestheticCheckNl && (
        <Text style={[styles.tipLine, { color: theme.textSecondary }]}>{kinestheticCheckNl}</Text>
      )}

      <View style={styles.evalButtonsRow}>
        {onNeedsPractice ? (
          <Pressable
            onPress={() => {
              Haptics.selectionAsync();
              onNeedsPractice();
            }}
            accessibilityRole="button"
            style={[
              styles.retryBtn,
              {
                backgroundColor: theme.surfaceElevated,
                borderColor: theme.border,
              },
            ]}
          >
            <RotateCcw size={15} color={theme.textSecondary} />
            <Text style={[styles.retryText, { color: theme.textPrimary }]}>
              {needsPracticeLabelNl}
            </Text>
          </Pressable>
        ) : (
          <Pressable
            onPress={onRetry}
            accessibilityRole="button"
            style={[
              styles.retryBtn,
              {
                backgroundColor: theme.surfaceElevated,
                borderColor: theme.border,
              },
            ]}
          >
            <RotateCcw size={16} color={theme.textSecondary} />
            <Text style={[styles.retryText, { color: theme.textPrimary }]}>Nog eens</Text>
          </Pressable>
        )}

        <Pressable
          onPress={() => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            onComplete();
          }}
          accessibilityRole="button"
          style={[styles.doneBtn, { backgroundColor: theme.olive }]}
        >
          <Check size={17} color="#FFFFFF" strokeWidth={2.8} />
          <Text style={styles.doneText}>{doneLabelNl}</Text>
        </Pressable>
      </View>

      {onNeedsPractice && (
        <Pressable onPress={onRetry} accessibilityRole="button" style={styles.retryLink}>
          <RotateCcw size={13} color={theme.textMuted} />
          <Text style={[styles.retryLinkText, { color: theme.textMuted }]}>Opnieuw opnemen</Text>
        </Pressable>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  evalStage: { width: "100%", alignItems: "center", gap: 14, paddingTop: 4 },
  abCompareRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  abPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1.5,
  },
  audioPillText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 13 },
  compareHint: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    marginTop: -6,
  },
  tipLine: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
    paddingHorizontal: 10,
  },
  evalButtonsRow: { flexDirection: "row", width: "100%", gap: 10, marginTop: 4 },
  retryBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1.5,
  },
  retryText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 14 },
  doneBtn: {
    flex: 1.35,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderRadius: 14,
  },
  doneText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 14, color: "#FFFFFF" },
  retryLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 10,
  },
  retryLinkText: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 13 },
});
