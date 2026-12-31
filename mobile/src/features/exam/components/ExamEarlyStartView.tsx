import React, { useCallback, useEffect, useRef } from "react";
import { BackHandler, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "expo-router";
import { ArrowRight, ClipboardCheck, Clock, LockOpen, ShieldCheck } from "lucide-react-native";
import { BottomDock, ResultHero, SurfaceCard, SuryoyeButton } from "@suryoye-ui";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";

interface ExamEarlyStartViewProps {
  title: string;
  intro: string;
  /** The effort, what passing changes, and what failing does not. */
  outcomes: [string, string, string];
  startLabel?: string;
  onStart: () => void;
  onBack: () => void;
}

const OUTCOME_ICONS = [Clock, LockOpen, ShieldCheck] as const;

export const ExamEarlyStartView: React.FC<ExamEarlyStartViewProps> = ({
  title,
  intro,
  outcomes,
  startLabel = "Start fasetoets",
  onStart,
  onBack,
}) => {
  const theme = useSuryoyeTheme();
  const onBackRef = useRef(onBack);
  useEffect(() => {
    onBackRef.current = onBack;
  });

  useFocusEffect(
    useCallback(() => {
      // Right after onboarding there is no previous screen, so back would close the app.
      const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
        onBackRef.current();
        return true;
      });
      return () => subscription.remove();
    }, [])
  );

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: theme.background }]}
      edges={["top", "bottom"]}
    >
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <ResultHero
          icon={<ClipboardCheck size={32} color={theme.oliveText} />}
          title={title}
          subtitle={intro}
        />
        <SurfaceCard tone="elevated" padding="md" style={styles.card}>
          {outcomes.map((outcome, idx) => {
            const Icon = OUTCOME_ICONS[idx];
            return (
              <View key={outcome} style={styles.outcomeRow}>
                <Icon size={20} color={theme.textSecondary} style={styles.outcomeIcon} />
                <Text style={[styles.outcomeText, { color: theme.textPrimary }]}>{outcome}</Text>
              </View>
            );
          })}
        </SurfaceCard>
      </ScrollView>
      <BottomDock>
        <SuryoyeButton
          label={startLabel}
          variant="primary"
          trailingIcon={ArrowRight}
          onPress={onStart}
          style={styles.fullWidthBtn}
        />
        <SuryoyeButton
          label="Terug naar leerpad"
          variant="secondary"
          onPress={onBack}
          style={styles.fullWidthBtn}
        />
      </BottomDock>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  content: {
    width: "100%",
    maxWidth: 600,
    alignSelf: "center",
    paddingHorizontal: 20,
    paddingTop: 28,
    paddingBottom: 24,
  },
  card: { width: "100%", marginTop: 20, gap: 14 },
  outcomeRow: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  outcomeIcon: { marginTop: 1, flexShrink: 0 },
  outcomeText: {
    flex: 1,
    minWidth: 0,
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 15,
    lineHeight: 22,
  },
  fullWidthBtn: { width: "100%" },
});
