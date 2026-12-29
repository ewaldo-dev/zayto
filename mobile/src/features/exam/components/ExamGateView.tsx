import React from "react";
import { StyleSheet } from "react-native";
import { ArrowRight, Lock } from "lucide-react-native";
import { ResultHero, ResultSummaryLayout, SuryoyeButton } from "@suryoye-ui";
import { useSuryoyeTheme } from "../../../theme/colors";

export interface ExamGateViewProps {
  examTitle: string;
  onStartRemediation: () => void;
  onBack: () => void;
  title?: string;
  subtitle?: string;
  primaryLabel?: string;
  backLabel?: string;
  tone?: "primary" | "terracotta";
}

export const ExamGateView: React.FC<ExamGateViewProps> = ({
  examTitle,
  onStartRemediation,
  onBack,
  title = "Eerst even je fouten oefenen",
  subtitle,
  primaryLabel = "Oefen mijn fouten (5 vragen)",
  backLabel = "Terug",
  tone = "primary",
}) => {
  const theme = useSuryoyeTheme();
  const isTerracotta = tone === "terracotta";
  const resolvedSubtitle =
    subtitle ??
    `Je vorige poging voor ${examTitle} was nog niet gehaald. Rond eerst een korte gerichte oefensessie van 5 vragen af om de toets weer vrij te spelen.`;

  return (
    <ResultSummaryLayout
      hero={
        <ResultHero
          icon={<Lock size={32} color={isTerracotta ? theme.terracottaText : theme.primaryText} />}
          title={title}
          subtitle={resolvedSubtitle}
          tone={tone}
          size="md"
        />
      }
      actions={
        <>
          <SuryoyeButton
            label={primaryLabel}
            variant={isTerracotta ? "terracotta" : "primary"}
            trailingIcon={
              <ArrowRight size={18} color={isTerracotta ? theme.onTerracotta : theme.onPrimary} />
            }
            onPress={onStartRemediation}
            style={styles.fullWidthBtn}
          />

          <SuryoyeButton
            label={backLabel}
            variant="secondary"
            onPress={onBack}
            style={styles.fullWidthBtn}
          />
        </>
      }
    />
  );
};

const styles = StyleSheet.create({
  fullWidthBtn: {
    width: "100%",
  },
});
