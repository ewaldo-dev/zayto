import { useEffect } from "react";
import { StyleSheet, Text } from "react-native";
import { useRouter } from "expo-router";
import { AlertCircle, ArrowRight, Signpost } from "lucide-react-native";
import {
  NoticeBox,
  ResultHero,
  ResultSummaryLayout,
  SurfaceCard,
  SuryoyeButton,
} from "@suryoye-ui";
import { getLearningPath } from "../../engine/learningPathMeta";
import { useAppStore } from "../../store/useAppStore";
import { useSuryoyeTheme } from "../../theme/colors";
import { SURAYT_FONTS } from "../../theme/typography";
import { StartPointSheet } from "./components/StartPointSheet";
import { usePathRenewedController } from "./hooks/usePathRenewedController";
import { describeStartPoint, START_POINT_SAVE_ERROR_NL } from "./model/startPointOptions";

/** Tells a learner of the old path once that nothing is lost, and where they go on (ADR-029). */
export default function PathRenewedScreen() {
  const router = useRouter();
  const isRenewed = getLearningPath().previousPath !== null;

  useEffect(() => {
    if (!isRenewed) router.replace("/(tabs)/learn");
  }, [isRenewed, router]);

  return isRenewed ? <PathRenewedView /> : null;
}

function PathRenewedView() {
  const theme = useSuryoyeTheme();
  const ctrl = usePathRenewedController();
  const hasStreak = useAppStore((s) => s.currentStreak > 0);
  const { partNl, chapterNl, reasonNl } = describeStartPoint(ctrl.startPoint);

  return (
    <>
      <ResultSummaryLayout
        testID="path-renewed"
        hero={
          <ResultHero
            icon={<Signpost size={32} color={theme.primaryText} />}
            tone="primary"
            title="Het leerpad is vernieuwd"
            subtitle={
              hasStreak ? "Je woorden, XP en reeks zijn er nog." : "Je woorden en XP zijn er nog."
            }
          />
        }
        progress={
          <>
            <Text style={[styles.note, { color: theme.textSecondary }]}>
              De hoofdstukken zijn nieuw ingedeeld en tellen daarom opnieuw.
            </Text>
            <SurfaceCard tone="elevated" padding="md" style={styles.card}>
              <Text style={[styles.label, { color: theme.textSecondary }]}>Jouw startpunt</Text>
              <Text style={[styles.part, { color: theme.textPrimary }]}>{partNl}</Text>
              <Text style={[styles.chapter, { color: theme.textPrimary }]}>{chapterNl}</Text>
              <Text style={[styles.reason, { color: theme.textSecondary }]}>{reasonNl}</Text>
              <Text style={[styles.later, { color: theme.textSecondary }]}>
                Je kunt dit later veranderen bij Instellingen.
              </Text>
            </SurfaceCard>
          </>
        }
        actions={
          <>
            {ctrl.saveFailed ? (
              <NoticeBox tone="error" live icon={<AlertCircle size={17} color={theme.errorText} />}>
                {START_POINT_SAVE_ERROR_NL}
              </NoticeBox>
            ) : null}
            <SuryoyeButton
              label="Ga verder"
              trailingIcon={ArrowRight}
              onPress={ctrl.handleContinue}
              disabled={ctrl.isSaving}
              style={styles.fullWidth}
            />
            <SuryoyeButton
              label="Ander startpunt kiezen"
              variant="ghost"
              onPress={ctrl.openSheet}
              disabled={ctrl.isSaving}
              style={styles.fullWidth}
            />
          </>
        }
      />
      <StartPointSheet
        visible={ctrl.isSheetOpen}
        startPoint={ctrl.startPoint}
        onSelect={ctrl.choose}
        onClose={ctrl.closeSheet}
      />
    </>
  );
}

const styles = StyleSheet.create({
  card: { width: "100%" },
  label: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 13, lineHeight: 18 },
  part: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 18, lineHeight: 25, marginTop: 4 },
  chapter: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 15, lineHeight: 21, marginTop: 2 },
  reason: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 14, lineHeight: 20, marginTop: 10 },
  later: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 14, lineHeight: 20, marginTop: 2 },
  note: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
    marginBottom: 14,
  },
  fullWidth: { width: "100%" },
});
