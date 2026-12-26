import React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ArrowRight, Lock } from "lucide-react-native";
import { ResultHero } from "../../../components/suryoye-ui/ResultHero";
import { SuryoyeButton } from "../../../components/suryoye-ui/SuryoyeButton";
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
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: theme.background }]}
      edges={["top", "bottom"]}
    >
      <ScrollView contentContainerStyle={styles.gateWrapper}>
        <ResultHero
          icon={<Lock size={32} color={isTerracotta ? theme.terracottaText : theme.primaryText} />}
          title={title}
          subtitle={resolvedSubtitle}
          tone={tone}
          size="md"
          style={styles.hero}
        />

        <View style={styles.actions}>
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
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  gateWrapper: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 26,
    paddingVertical: 20,
    maxWidth: 480,
    alignSelf: "center",
    width: "100%",
  },
  hero: {
    marginBottom: 26,
  },
  actions: {
    width: "100%",
    gap: 10,
  },
  fullWidthBtn: {
    width: "100%",
  },
});
