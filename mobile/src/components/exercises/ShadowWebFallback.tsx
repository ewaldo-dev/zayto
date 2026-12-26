import React, { useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Check, Volume2 } from "lucide-react-native";
import { useSuryoyeTheme } from "../../theme/colors";
import { SURAYT_FONTS } from "../../theme/typography";
import { SuryoyeButton } from "../suryoye-ui/SuryoyeButton";

interface ShadowWebFallbackProps {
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
  kinestheticCheckNl,
  doneLabelNl,
  onPlayNative,
  onComplete,
}) => {
  const theme = useSuryoyeTheme();
  const [webStep, setWebStep] = useState<0 | 1 | 2>(0);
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
      <View style={styles.webStepsRow}>
        {WEB_STEP_LABELS.map((label, idx) => {
          const active = webStep === idx;
          const done = webStep > idx;
          return (
            <View
              key={label}
              style={[
                styles.webStepPill,
                {
                  backgroundColor: active
                    ? theme.primarySoft
                    : done
                      ? theme.oliveSoft
                      : theme.surface,
                  borderColor: active ? theme.primary : done ? theme.olive : theme.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.webStepText,
                  {
                    color: active
                      ? theme.primaryText
                      : done
                        ? theme.oliveText
                        : theme.textSecondary,
                  },
                ]}
              >
                {label}
              </Text>
            </View>
          );
        })}
      </View>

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
        haptic="selection"
        onPress={handleAdvance}
        icon={
          webStep === 2 ? (
            <Check size={17} color={theme.onOlive} strokeWidth={2.8} />
          ) : (
            <Volume2 size={17} color={theme.onPrimary} />
          )
        }
        style={styles.webActionBtn}
        labelStyle={styles.doneText}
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
  webStepPill: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  webStepText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 11 },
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
  doneText: { fontSize: 14 },
});
