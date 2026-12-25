import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ArrowRight, Bookmark, Check, Mic, RotateCcw, Volume2 } from "lucide-react-native";
import { triggerSelectionHaptic } from "../../core/utils/hapticsUtils";
import { useSuryoyeTheme } from "../../theme/colors";
import { preventOrphanWrap, SURAYT_FONTS } from "../../theme/typography";
import { PlaybackPhase } from "../../features/quiz/hooks/useShadowRecorder";
import { SuryoyeButton } from "../suryoye-ui/SuryoyeButton";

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
 * Post-recording A/B comparison box (balanced 2-pill row + grouped Re-record pill),
 * warm listening tip, and balanced single-line evaluation actions.
 */
export const ShadowComparePanel: React.FC<ShadowComparePanelProps> = ({
  playbackPhase,
  kinestheticCheckNl,
  doneLabelNl,
  needsPracticeLabelNl = "Bewaar voor later",
  onPlayNative,
  onReplayComparison,
  onRetry,
  onNeedsPractice,
  onComplete,
}) => {
  const theme = useSuryoyeTheme();

  return (
    <View style={styles.evalStage}>
      <View
        style={[
          styles.compareGroup,
          { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
        ]}
      >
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
            <Volume2
              size={15}
              color={playbackPhase === "native" ? theme.onPrimary : theme.textPrimary}
            />
            <Text
              style={[
                styles.audioPillText,
                { color: playbackPhase === "native" ? theme.onPrimary : theme.textPrimary },
              ]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.85}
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
            <Mic size={15} color={playbackPhase === "user" ? theme.onOlive : theme.oliveText} />
            <Text
              style={[
                styles.audioPillText,
                { color: playbackPhase === "user" ? theme.onOlive : theme.oliveText },
              ]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.85}
            >
              2. Jouw stem
            </Text>
          </Pressable>
        </View>

        <Text
          android_hyphenationFrequency="none"
          textBreakStrategy="balanced"
          lineBreakStrategyIOS="push-out"
          style={[styles.compareHint, { color: theme.textMuted }]}
        >
          {preventOrphanWrap("Tik op Jouw stem om opnieuw te vergelijken")}
        </Text>

        {onNeedsPractice && (
          <Pressable
            onPress={() => {
              triggerSelectionHaptic();
              onRetry();
            }}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Opnieuw opnemen"
            style={({ pressed }) => [
              styles.reRecordPill,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
                opacity: pressed ? 0.78 : 1,
              },
            ]}
          >
            <RotateCcw size={13} color={theme.textSecondary} />
            <Text style={[styles.reRecordText, { color: theme.textSecondary }]}>
              Opnieuw opnemen
            </Text>
          </Pressable>
        )}
      </View>

      {kinestheticCheckNl && (
        <Text
          android_hyphenationFrequency="none"
          textBreakStrategy="balanced"
          lineBreakStrategyIOS="push-out"
          style={[styles.tipLine, { color: theme.textSecondary }]}
        >
          {preventOrphanWrap(kinestheticCheckNl)}
        </Text>
      )}

      <View style={styles.evalActionsStack}>
        <SuryoyeButton
          testID="shadow-eval-complete-btn"
          label={doneLabelNl}
          variant="growth"
          haptic="success"
          onPress={onComplete}
          icon={<Check size={17} color={theme.onOlive} strokeWidth={2.8} />}
          style={styles.primaryEvalBtn}
          labelStyle={styles.primaryEvalLabel}
        />

        {onNeedsPractice ? (
          <SuryoyeButton
            testID="shadow-eval-save-btn"
            label={needsPracticeLabelNl}
            variant="secondary"
            haptic="selection"
            onPress={onNeedsPractice}
            icon={<Bookmark size={15} color={theme.textSecondary} />}
            style={styles.secondaryEvalBtn}
            labelStyle={[styles.secondaryEvalLabel, { color: theme.textSecondary }]}
          />
        ) : (
          <SuryoyeButton
            testID="shadow-eval-retry-btn"
            label="Nog eens"
            variant="secondary"
            haptic="selection"
            onPress={onRetry}
            icon={<RotateCcw size={15} color={theme.textSecondary} />}
            style={styles.secondaryEvalBtn}
            labelStyle={[styles.secondaryEvalLabel, { color: theme.textSecondary }]}
          />
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  evalStage: { width: "100%", alignItems: "center", gap: 14, paddingTop: 4 },
  compareGroup: {
    width: "100%",
    borderRadius: 16,
    borderWidth: 1,
    paddingVertical: 14,
    paddingHorizontal: 12,
    alignItems: "center",
    gap: 10,
  },
  abCompareRow: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  abPill: {
    flex: 1,
    minHeight: 42,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1.5,
    overflow: "hidden",
  },
  audioPillText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 13, flexShrink: 1 },
  compareHint: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 12, textAlign: "center" },
  reRecordPill: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  reRecordText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 12 },
  tipLine: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
    paddingHorizontal: 10,
  },
  evalActionsStack: {
    width: "100%",
    gap: 8,
    marginTop: 2,
  },
  primaryEvalBtn: {
    width: "100%",
    minHeight: 48,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  primaryEvalLabel: {
    fontSize: 15,
  },
  secondaryEvalBtn: {
    width: "100%",
    minHeight: 44,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  secondaryEvalLabel: {
    fontSize: 14,
  },
});
