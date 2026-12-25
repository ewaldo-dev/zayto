import React from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Pause, Play, SkipBack, SkipForward, Volume2 } from "lucide-react-native";
import { triggerSelectionHaptic } from "../../../core/utils/hapticsUtils";
import { useSuryoyeTheme } from "../../../theme/colors";
import { centeredContentStyle } from "../../../theme/layout";
import { SURAYT_FONTS } from "../../../theme/typography";

interface ReadingAudioBarProps {
  activeParagraphIndex: number;
  totalParagraphs: number;
  hasPrevAudio: boolean;
  hasNextAudio: boolean;
  isPlaying: boolean;
  isPaused?: boolean;
  isLoading: boolean;
  playbackRate: 0.75 | 1.0;
  onTogglePlay: () => void;
  onPrevAudio: () => void;
  onNextAudio: () => void;
  onToggleSpeed: () => void;
}

/**
 * Floating bottom mini-player for Qëryono story audio with 0.75x / 1.0x speed
 * switching and paragraph-to-paragraph stepping, respecting bottom safe-area insets.
 */
export const ReadingAudioBar: React.FC<ReadingAudioBarProps> = ({
  activeParagraphIndex,
  totalParagraphs,
  hasPrevAudio,
  hasNextAudio,
  isPlaying,
  isPaused = false,
  isLoading,
  playbackRate,
  onTogglePlay,
  onPrevAudio,
  onNextAudio,
  onToggleSpeed,
}) => {
  const theme = useSuryoyeTheme();
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.barWrap,
        {
          backgroundColor: theme.surfaceElevated,
          borderTopColor: theme.border,
          paddingBottom: Math.max(insets.bottom + 8, 14),
        },
      ]}
    >
      <View style={styles.barInner}>
        <View style={styles.metaWrap}>
          <View style={[styles.iconBadge, { backgroundColor: theme.primarySoft }]}>
            <Volume2 size={15} color={theme.primaryText} />
          </View>
          <View style={styles.labelCol}>
            <Text style={[styles.title, { color: theme.textPrimary }]}>Audio</Text>
            <Text style={[styles.subtitle, { color: theme.textMuted }]}>
              {isPaused
                ? `Pauze: ${activeParagraphIndex + 1}/${totalParagraphs}`
                : `Deel ${activeParagraphIndex + 1}/${totalParagraphs}`}
            </Text>
          </View>
        </View>

        <View style={styles.controlsRow}>
          <Pressable
            onPress={() => {
              triggerSelectionHaptic();
              onToggleSpeed();
            }}
            hitSlop={6}
            style={[
              styles.speedBtn,
              {
                backgroundColor: playbackRate === 0.75 ? theme.primarySoft : theme.surface,
                borderColor: playbackRate === 0.75 ? theme.primary : theme.border,
              },
            ]}
            accessibilityRole="button"
            accessibilityLabel="Wissel afspeelsnelheid"
          >
            <Text
              style={[
                styles.speedText,
                { color: playbackRate === 0.75 ? theme.primaryText : theme.textSecondary },
              ]}
            >
              {playbackRate === 0.75 ? "0.75x" : "1.0x"}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => {
              if (!hasPrevAudio) return;
              triggerSelectionHaptic();
              onPrevAudio();
            }}
            disabled={!hasPrevAudio}
            hitSlop={6}
            style={[styles.stepBtn, { opacity: hasPrevAudio ? 1 : 0.35 }]}
            accessibilityRole="button"
            accessibilityLabel="Vorige audio-alinea"
          >
            <SkipBack size={17} color={theme.textPrimary} />
          </Pressable>

          <Pressable
            onPress={() => {
              triggerSelectionHaptic();
              onTogglePlay();
            }}
            style={[styles.playBtn, { backgroundColor: theme.primary }]}
            accessibilityRole="button"
            accessibilityLabel={
              isPlaying ? "Pauzeer audio" : isPaused ? "Hervat audio" : "Speel audio af"
            }
          >
            {isLoading ? (
              <ActivityIndicator size="small" color={theme.onPrimary} />
            ) : isPlaying ? (
              <Pause size={17} color={theme.onPrimary} />
            ) : (
              <Play size={17} color={theme.onPrimary} />
            )}
          </Pressable>

          <Pressable
            onPress={() => {
              if (!hasNextAudio) return;
              triggerSelectionHaptic();
              onNextAudio();
            }}
            disabled={!hasNextAudio}
            hitSlop={6}
            style={[styles.stepBtn, { opacity: hasNextAudio ? 1 : 0.35 }]}
            accessibilityRole="button"
            accessibilityLabel="Volgende audio-alinea"
          >
            <SkipForward size={17} color={theme.textPrimary} />
          </Pressable>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  barWrap: {
    borderTopWidth: 1,
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  barInner: {
    ...centeredContentStyle,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  metaWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  iconBadge: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  labelCol: { flex: 1, minWidth: 0 },
  title: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 13 },
  subtitle: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 11.5 },
  controlsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexShrink: 0,
  },
  speedBtn: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  speedText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 11 },
  stepBtn: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  playBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
  },
});
