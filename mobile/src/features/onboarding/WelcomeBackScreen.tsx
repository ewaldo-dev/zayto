import { Image, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AlertCircle, ArrowRight, BookOpen, RotateCcw } from "lucide-react-native";
import {
  BottomSheet,
  LevelBadge,
  NoticeBox,
  Pill,
  SheetHeader,
  SummaryStatTile,
  SurfaceCard,
  SuryoyeButton,
} from "@suryoye-ui";
import { useSuryoyeTheme } from "../../theme/colors";
import { COMPACT_HEIGHT_BREAKPOINT } from "../../theme/layout";
import { padSertoText, SURAYT_FONTS } from "../../theme/typography";
import { useWelcomeBackController } from "./hooks/useWelcomeBackController";

/**
 * Calm, guilt-free return screen shown once after reinstalling Zayto when OS
 * backup restores meaningful learner progress.
 */
export default function WelcomeBackScreen() {
  const theme = useSuryoyeTheme();
  const { height: windowHeight } = useWindowDimensions();
  const compact = windowHeight < COMPACT_HEIGHT_BREAKPOINT;
  const ctrl = useWelcomeBackController();
  const { summary } = ctrl;
  const showStreakPill = summary.currentStreak > 0;

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: theme.background }]}
      edges={["top", "bottom"]}
    >
      <ScrollView
        contentContainerStyle={[styles.scrollContent, compact && styles.scrollContentCompact]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.headerBlock}>
          <Image
            source={require("../../../assets/images/splash-icon.png")}
            style={[styles.logo, compact && styles.logoCompact]}
            resizeMode="contain"
            accessibilityLabel="Zayto logo"
          />

          <Text
            style={[
              styles.heroSerto,
              compact && styles.heroSertoCompact,
              { color: theme.textPrimary },
            ]}
          >
            {padSertoText("ܒܫܰܝܢܐ")}
          </Text>
          <Text
            style={[
              styles.heroLatin,
              compact && styles.heroLatinCompact,
              { color: theme.primaryText },
            ]}
          >
            B šayno
          </Text>

          <Text
            style={[styles.title, compact && styles.titleCompact, { color: theme.textPrimary }]}
          >
            Welkom terug
          </Text>
          <Text
            style={[
              styles.subtitle,
              compact && styles.subtitleCompact,
              { color: theme.textSecondary },
            ]}
          >
            Je leervoortgang is hersteld. Even weggeweest? De app helpt je vanzelf weer op gang met
            herhalen.
          </Text>
          {ctrl.restoredUntilLabel ? (
            <Text
              testID="welcome-back-restored-until"
              style={[styles.restoredUntil, { color: theme.textPrimary }]}
            >
              {ctrl.restoredUntilLabel}
            </Text>
          ) : null}
        </View>

        <SurfaceCard
          testID="welcome-back-summary-card"
          tone="surface"
          padding="md"
          style={styles.summaryCard}
        >
          <View style={styles.levelRow}>
            <View style={styles.levelIdentity}>
              <LevelBadge tier={summary.levelProgress.tier} size={36} />
              <View style={styles.levelTextCol}>
                <Text style={[styles.levelTitle, { color: theme.textPrimary }]}>
                  {`Level ${summary.levelProgress.level}: ${summary.levelProgress.tier.titleNl}`}
                </Text>
                <Text style={[styles.levelXp, { color: theme.textSecondary }]}>
                  {`${summary.totalXp.toLocaleString("nl-NL")} XP behaald`}
                </Text>
              </View>
            </View>
            {showStreakPill ? (
              <Pill
                testID="welcome-back-streak-pill"
                label={
                  summary.currentStreak === 1
                    ? "1 dag reeks"
                    : `${summary.currentStreak} dagen reeks`
                }
                tone="gold"
                size="sm"
              />
            ) : null}
          </View>

          <View
            testID="welcome-back-resume-box"
            style={[
              styles.resumeBox,
              { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
            ]}
          >
            <BookOpen size={16} color={theme.oliveText} />
            <Text style={[styles.resumeText, { color: theme.textPrimary }]}>
              {summary.resumeLabel}
            </Text>
          </View>

          <View testID="welcome-back-stats-row" style={styles.statsRow}>
            <SummaryStatTile
              value={summary.learnedCount}
              label={summary.learnedLabel}
              tone="neutral"
            />
            <SummaryStatTile
              value={summary.completedLessonsCount}
              label={summary.completedLessonsLabel}
              tone="neutral"
            />
          </View>
        </SurfaceCard>
      </ScrollView>

      <View style={[styles.bottomDock, { backgroundColor: theme.background }]}>
        {ctrl.errorMessage ? (
          <NoticeBox
            tone="error"
            live
            icon={<AlertCircle size={17} color={theme.errorText} />}
            style={styles.errorNotice}
          >
            {ctrl.errorMessage}
          </NoticeBox>
        ) : null}

        <SuryoyeButton
          testID="welcome-back-continue-btn"
          label="Verder leren"
          onPress={ctrl.handleContinue}
          variant="primary"
          trailingIcon={<ArrowRight size={17} color={theme.onPrimary} />}
          style={styles.primaryBtn}
        />

        <SuryoyeButton
          testID="welcome-back-reset-trigger"
          label="Opnieuw beginnen"
          onPress={ctrl.openResetSheet}
          variant="ghost"
          size="sm"
          icon={<RotateCcw size={14} color={theme.textSecondary} />}
          style={styles.resetBtn}
        />
      </View>

      <BottomSheet
        visible={ctrl.resetSheetOpen}
        onClose={ctrl.closeResetSheet}
        scrollable
        testID="welcome-back-reset-sheet"
        header={
          <SheetHeader
            title="Opnieuw beginnen?"
            subtitle="Je herstelde leervoortgang, behaalde toetsen en alle lokale kopieën in de app worden gewist. Bestanden die je zelf hebt opgeslagen blijven staan. Dit kun je niet ongedaan maken."
            titleAccessibilityRole="header"
            onClose={ctrl.closeResetSheet}
          />
        }
      >
        {ctrl.previousDescription ? (
          <View style={styles.previousProgress}>
            <NoticeBox tone="info" title="Verkeerde voortgang teruggezet?">
              {`Je vorige voortgang staat nog op deze telefoon: ${ctrl.previousDescription}`}
            </NoticeBox>
            <SuryoyeButton
              testID="welcome-back-restore-previous"
              label="Vorige voortgang terugzetten"
              onPress={ctrl.handleRestorePrevious}
              variant="secondary"
              haptic="impact"
            />
          </View>
        ) : null}
        <View style={styles.sheetActions}>
          <SuryoyeButton
            testID="welcome-back-reset-cancel"
            label="Annuleren"
            onPress={ctrl.closeResetSheet}
            variant="secondary"
            haptic="selection"
            style={styles.sheetBtn}
          />
          <SuryoyeButton
            testID="welcome-back-reset-confirm"
            label="Ja, wis mijn voortgang"
            onPress={ctrl.handleConfirmReset}
            variant="error"
            style={styles.sheetBtn}
          />
        </View>
      </BottomSheet>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 22,
    paddingVertical: 20,
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
    gap: 18,
  },
  scrollContentCompact: {
    justifyContent: "flex-start",
    paddingVertical: 12,
    gap: 14,
  },
  headerBlock: { alignItems: "center", width: "100%" },
  logo: { width: 68, height: 68, marginBottom: 8 },
  logoCompact: { width: 48, height: 48, marginBottom: 4 },
  heroSerto: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 44,
    lineHeight: 68,
    paddingHorizontal: 14,
    includeFontPadding: true,
    writingDirection: "rtl",
    textAlign: "center",
  },
  heroSertoCompact: { fontSize: 34, lineHeight: 53 },
  heroLatin: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 15,
    marginTop: -2,
    marginBottom: 12,
  },
  heroLatinCompact: { marginBottom: 8 },
  title: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 24,
    lineHeight: 31,
    textAlign: "center",
    marginBottom: 8,
  },
  titleCompact: { fontSize: 21, lineHeight: 28, marginBottom: 6 },
  subtitle: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 14,
    lineHeight: 21,
    textAlign: "center",
    maxWidth: 340,
  },
  subtitleCompact: { fontSize: 13, lineHeight: 19 },
  restoredUntil: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
    lineHeight: 19,
    textAlign: "center",
    marginTop: 8,
  },
  summaryCard: { width: "100%", gap: 12 },
  levelRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  levelIdentity: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
    minWidth: 160,
  },
  levelTextCol: { flex: 1, minWidth: 0 },
  levelTitle: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 15, lineHeight: 20 },
  levelXp: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 13, marginTop: 2 },
  resumeBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  resumeText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
    lineHeight: 18,
    flex: 1,
    flexShrink: 1,
  },
  statsRow: {
    flexDirection: "row",
    alignItems: "stretch",
    gap: 8,
    width: "100%",
  },
  bottomDock: {
    paddingHorizontal: 22,
    paddingTop: 20,
    paddingBottom: 18,
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
    alignItems: "center",
  },
  errorNotice: {
    width: "100%",
    marginBottom: 8,
  },
  primaryBtn: { width: "100%" },
  resetBtn: {
    marginTop: 10,
  },
  previousProgress: { gap: 10, marginTop: 14 },
  sheetActions: {
    gap: 10,
    marginTop: 14,
  },
  sheetBtn: {
    width: "100%",
  },
});
