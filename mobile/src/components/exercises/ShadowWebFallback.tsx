import React, { useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Check, Volume2 } from "lucide-react-native";
import { useSuryoyeTheme } from "../../theme/colors";
import { SURAYT_FONTS } from "../../theme/typography";
import { Pill, SuryoyeButton } from "@suryoye-ui";

interface ShadowWebFallbackProps {
  /** Without a recording there is nothing to hear or compare, only something to read aloud. */
  hasNativeAudio: boolean;
  kinestheticCheckNl?: string | null;
  doneLabelNl: string;
  onPlayNative: () => Promise<void>;
  onComplete: () => void;
}

const WEB_STEP_LABELS = ["1. Luister", "2. Spreek na", "3. Vergelijk"] as const;

/**
 * Guided 3-step speaking practice fallback for web browsers where native
 * hold-to-record microphone capture is unavailable. Keyed by prompt.id.
 */
export const ShadowWebFallback: React.FC<ShadowWebFallbackProps> = ({
  hasNativeAudio,
  kinestheticCheckNl,
  doneLabelNl,
  onPlayNative,
  onComplete,
}) => {
  const theme = useSuryoyeTheme();
  const [webStep, setWebStep] = useState<0 | 1 | 2>(hasNativeAudio ? 0 : 2);
  const isAdvancingRef = useRef(false);

  const handleAdvance = async () => {
    if (isAdvancingRef.current) return;
    isAdvancingRef.current = true;
    try {
      if (webStep === 0) {
        await onPlayNative();
        setWebStep(1);
        return;
      }
      if (webStep === 1) {
        await onPlayNative();
        setWebStep(2);
        return;
      }
      onComplete();
    } finally {
      isAdvancingRef.current = false;
    }
  };

  return (
    <View style={styles.evalStage}>
      {hasNativeAudio ? (
        <View style={styles.webStepsRow}>
          {WEB_STEP_LABELS.map((label, idx) => {
            const active = webStep === idx;
            const done = webStep > idx;
            return (
              <Pill
                key={label}
                label={label}
                tone={active ? "primary" : done ? "olive" : "neutral"}
                size="xs"
                bordered
              />
            );
          })}
        </View>
      ) : (
        <Text style={[styles.tipLine, { color: theme.textSecondary }]}>Lees het hardop voor.</Text>
      )}

      {kinestheticCheckNl && (
        <Text style={[styles.tipLine, { color: theme.textSecondary }]}>{kinestheticCheckNl}</Text>
      )}

      <SuryoyeButton
        label={
          webStep === 0
            ? "Luister en spreek hardop na"
            : webStep === 1
              ? "Luister opnieuw en vergelijk"
              : doneLabelNl
        }
        variant={webStep === 2 ? "growth" : "primary"}
        haptic={webStep === 2 ? "selection" : "none"}
        onPress={handleAdvance}
        icon={webStep === 2 ? Check : Volume2}
        style={styles.webActionBtn}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  evalStage: { width: "100%", alignItems: "center", gap: 14, paddingTop: 4 },
  webStepsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 8,
  },
  tipLine: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
    paddingHorizontal: 10,
  },
  webActionBtn: {
    width: "100%",
  },
});
