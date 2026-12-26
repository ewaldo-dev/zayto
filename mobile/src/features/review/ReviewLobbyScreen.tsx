import { useCallback, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Layers,
  RotateCcw,
  Volume2,
  VolumeX,
} from "lucide-react-native";
import { useSuryoyeTheme } from "../../theme/colors";
import { centeredContentStyle, COMPACT_HEIGHT_BREAKPOINT } from "../../theme/layout";
import { triggerImpactHaptic, triggerSelectionHaptic } from "../../core/utils/hapticsUtils";
import { useAppStore } from "../../store/useAppStore";
import {
  analyticsRepository,
  examRepository,
  speakingProgressRepository,
  SpeakingSummary,
  studyContentRepository,
  VocabularyBreakdown,
} from "../../core/db/repositories";
import { Pill } from "../../components/suryoye-ui/Pill";
import { SpeakingQueueBanner } from "../../components/exercises/SpeakingQueueBanner";
import { syncUserStatsFromDb } from "../../engine/tracker";
import { resolveScriptPhaseSummary } from "../alphabet/engine/scriptCurriculum";
import { SCRIPT_PHASE_EXAM_KEY } from "../alphabet/engine/scriptExamEngine";
import { ReviewEmptyStateCard } from "./components/ReviewEmptyStateCard";
import { buildReviewLobbyViewModel } from "./reviewLobbyModel";
import { formatDueCountsNl, resolvePlannedReviewCounts } from "./model/reviewDueModel";

interface ReviewLobbyState {
  breakdown: VocabularyBreakdown;
  struggleCount: number;
  isScriptPhasePending: boolean;
  isScriptPhaseSkipped: boolean;
  scriptDueCount: number;
  scriptLearnedCount: number;
  wordSpeakingSummary: SpeakingSummary;
}

function readReviewLobbyState(): ReviewLobbyState {
  const breakdown = analyticsRepository.getVocabularyBreakdown();
  const struggleCount = analyticsRepository.getStruggleWords(10).length;
  const scriptExamResult = examRepository.getResult(SCRIPT_PHASE_EXAM_KEY);
  const isScriptPhaseSkipped = studyContentRepository.isScriptPhaseSkipped();
  const scriptPhase = resolveScriptPhaseSummary(
    studyContentRepository.getScriptLessonProgress(),
    isScriptPhaseSkipped,
    scriptExamResult
  );
  const scriptDueCount = isScriptPhaseSkipped ? 0 : analyticsRepository.getDueScriptReviewCount();
  const scriptLearnedCount = isScriptPhaseSkipped ? 0 : analyticsRepository.getScriptLearnedCount();
  const wordSpeakingSummary = speakingProgressRepository.getTrackedSummaryByKinds(["word"]);
  return {
    breakdown,
    struggleCount,
    isScriptPhasePending: !scriptPhase.isPhaseFullyPassed,
    isScriptPhaseSkipped,
    scriptDueCount,
    scriptLearnedCount,
    wordSpeakingSummary,
  };
}

export default function ReviewLobbyScreen() {
  const theme = useSuryoyeTheme();
  const router = useRouter();
  const { height: windowHeight } = useWindowDimensions();
  const isCompactHeight = windowHeight < COMPACT_HEIGHT_BREAKPOINT;

  const reviewSilentMode = useAppStore((s) => s.reviewSilentMode);
  const setReviewSilentMode = useAppStore((s) => s.setReviewSilentMode);

  const [state, setState] = useState<ReviewLobbyState>(() => readReviewLobbyState());
  const hasFocusedOnceRef = useRef(false);

  useFocusEffect(
    useCallback(() => {
      if (!hasFocusedOnceRef.current) {
        hasFocusedOnceRef.current = true;
        return;
      }
      try {
        syncUserStatsFromDb();
      } catch {
        // Ignore transient sync errors
      }
      setState(readReviewLobbyState());
    }, [])
  );

  const wordDueCount = state.breakdown.dueNowCount;
  const scriptDueCount = state.scriptDueCount;
  const learnedCount =
    state.breakdown.learningCount + state.breakdown.reviewCount + state.breakdown.masteredCount;
  const planned = resolvePlannedReviewCounts(wordDueCount, scriptDueCount);
  const totalDueCount = wordDueCount + scriptDueCount;
  const earlyRoundSize = Math.min(10, learnedCount);
  const vm = buildReviewLobbyViewModel({
    dueCount: wordDueCount,
    learnedCount,
    isScriptPhasePending: state.isScriptPhasePending,
    scriptDueCount,
    scriptLearnedCount: state.scriptLearnedCount,
  });
  const wordPhrase = learnedCount === 1 ? "1 geleerd woord" : `${learnedCount} geleerde woorden`;
  const scriptPhrase =
    state.scriptLearnedCount === 1
      ? "1 geoefend teken"
      : `${state.scriptLearnedCount} geoefende tekens`;
  const caughtUpBody =
    learnedCount > 0 && state.scriptLearnedCount > 0
      ? `Al je ${wordPhrase} en ${scriptPhrase} zitten fris in je geheugen.`
      : learnedCount > 0
        ? `Al je ${wordPhrase} zitten fris in je geheugen. Wil je toch een kort rondje extra oefenen?`
        : state.scriptLearnedCount === 1
          ? "Je geoefende teken zit fris in je geheugen."
          : `Je ${scriptPhrase} zitten fris in je geheugen.`;
  const heroBody =
    planned.wordCount > 0 && planned.scriptCount > 0
      ? "Korte ronde uit je geleerde woorden en geoefende tekens. Je kunt op elk moment veilig stoppen."
      : planned.scriptCount > 0
        ? "Korte ronde uit je geoefende tekens. Je kunt op elk moment veilig stoppen."
        : "Korte ronde van maximaal 10 kaarten uit je geleerde woorden. Je kunt op elk moment veilig stoppen.";

  const startSession = (mode: "due" | "early" | "struggle") => {
    triggerImpactHaptic("light");
    const silentParam = reviewSilentMode ? "1" : "0";
    router.push(`/review-session?mode=${mode}&silent=${silentParam}` as any);
  };

  const toggleSilentMode = () => {
    triggerSelectionHaptic();
    setReviewSilentMode(!reviewSilentMode);
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]} edges={["top"]}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          isCompactHeight && styles.scrollContentCompact,
          vm.isEmptyState && styles.scrollContentEmpty,
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.headerRow, isCompactHeight && styles.headerRowCompact]}>
          <View style={styles.headerTitleWrap}>
            <Text style={[styles.screenTitle, { color: theme.textPrimary }]}>Oefenen</Text>
            <Text style={[styles.screenSubtitle, { color: theme.textSecondary }]}>
              {vm.headerSubtitle}
            </Text>
          </View>

          {vm.showSoundToggle && (
            <Pill
              label={reviewSilentMode ? "Stil oefenen" : "Geluid aan"}
              tone={reviewSilentMode ? "neutral" : "primary"}
              size="md"
              bordered
              onPress={toggleSilentMode}
              accessibilityRole="switch"
              checked={!reviewSilentMode}
              leadingIcon={
                reviewSilentMode ? (
                  <VolumeX size={15} color={theme.textSecondary} />
                ) : (
                  <Volume2 size={15} color={theme.primaryText} />
                )
              }
            />
          )}
        </View>

        {totalDueCount > 0 ? (
          <View
            testID="review-hero-card"
            style={[
              styles.heroCard,
              isCompactHeight && styles.heroCardCompact,
              { backgroundColor: theme.olive, shadowColor: theme.olive },
            ]}
          >
            <View style={styles.heroTopRow}>
              <View style={styles.kickerRow}>
                <Layers size={14} color={theme.onOlive} />
                <Text style={[styles.heroKicker, { color: theme.onSolidMuted }]}>
                  KLAAR VOOR HERHALING
                </Text>
              </View>
              <Pill
                label={`${formatDueCountsNl(wordDueCount, scriptDueCount)} open`}
                tone="solidTranslucent"
                style={styles.heroPill}
              />
            </View>

            <Text style={[styles.heroTitle, { color: theme.onSolid }]}>
              {formatDueCountsNl(planned.wordCount, planned.scriptCount)} oefenen
            </Text>
            <Text style={[styles.heroBody, { color: theme.onSolidMuted }]}>{heroBody}</Text>

            <Pressable
              onPress={() => startSession("due")}
              style={({ pressed }) => [
                styles.heroCtaBtn,
                isCompactHeight && styles.btnCompact,
                { backgroundColor: theme.onSolid, opacity: pressed ? 0.92 : 1 },
              ]}
            >
              {/* contrast-allow: white-pill */}
              <Text style={[styles.heroCtaText, { color: theme.olive }]}>Start oefening</Text>
              {/* contrast-allow: white-pill */}
              <ArrowRight size={16} color={theme.olive} style={styles.btnIcon} />
            </Pressable>
          </View>
        ) : vm.isCaughtUp ? (
          <View
            testID="review-caught-up-card"
            style={[
              styles.card,
              isCompactHeight && styles.cardCompact,
              { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
            ]}
          >
            <View
              style={[
                styles.iconCircle,
                isCompactHeight && styles.iconCircleCompact,
                { backgroundColor: theme.oliveSoft },
              ]}
            >
              <CheckCircle2 size={isCompactHeight ? 26 : 30} color={theme.oliveText} />
            </View>
            <Text
              style={[
                styles.cardTitle,
                isCompactHeight && styles.cardTitleCompact,
                { color: theme.textPrimary },
              ]}
            >
              Helemaal bijgewerkt voor vandaag
            </Text>
            <Text
              style={[
                styles.cardBody,
                isCompactHeight && styles.cardBodyCompact,
                { color: theme.textSecondary },
              ]}
            >
              {caughtUpBody}
            </Text>

            {learnedCount > 0 ? (
              <Pressable
                onPress={() => startSession("early")}
                style={({ pressed }) => [
                  styles.primaryBtn,
                  isCompactHeight && styles.btnCompact,
                  { backgroundColor: theme.olive, opacity: pressed ? 0.92 : 1 },
                ]}
              >
                <RotateCcw size={16} color={theme.onOlive} style={styles.btnIcon} />
                <Text
                  testID="review-early-btn-text"
                  style={[styles.primaryBtnText, { color: theme.onOlive }]}
                >
                  Vroeg herhalen ({earlyRoundSize} {earlyRoundSize === 1 ? "woord" : "woorden"})
                </Text>
              </Pressable>
            ) : (
              <Pressable
                onPress={() => {
                  triggerImpactHaptic("light");
                  router.push("/alphabet/practice" as any);
                }}
                style={({ pressed }) => [
                  styles.primaryBtn,
                  isCompactHeight && styles.btnCompact,
                  { backgroundColor: theme.olive, opacity: pressed ? 0.92 : 1 },
                ]}
              >
                <RotateCcw size={16} color={theme.onOlive} style={styles.btnIcon} />
                <Text style={[styles.primaryBtnText, { color: theme.onOlive }]}>
                  Alfabet oefenen
                </Text>
              </Pressable>
            )}
          </View>
        ) : (
          <View style={[styles.emptyCenterWrap, isCompactHeight && styles.emptyCenterWrapCompact]}>
            <ReviewEmptyStateCard
              copy={vm.emptyCopy}
              compact={isCompactHeight}
              onGoToLearnPath={() => {
                triggerImpactHaptic("light");
                router.push("/(tabs)/learn" as any);
              }}
            />
          </View>
        )}

        {state.struggleCount > 0 && (
          <Pressable
            onPress={() => startSession("struggle")}
            style={({ pressed }) => [
              styles.struggleCard,
              {
                backgroundColor: theme.surfaceElevated,
                borderColor: theme.border,
                opacity: pressed ? 0.88 : 1,
              },
            ]}
          >
            <View style={[styles.struggleIcon, { backgroundColor: theme.terracottaSoft }]}>
              <AlertCircle size={18} color={theme.terracottaText} />
            </View>
            <View style={styles.struggleTextWrap}>
              <Text style={[styles.struggleTitle, { color: theme.textPrimary }]}>
                Moeilijke woorden ({state.struggleCount})
              </Text>
              <Text style={[styles.struggleSub, { color: theme.textSecondary }]}>
                Gericht oefenen op woorden waar je eerder fouten mee maakte
              </Text>
            </View>
            <ArrowRight size={17} color={theme.textMuted} />
          </Pressable>
        )}

        <SpeakingQueueBanner
          summary={state.wordSpeakingSummary}
          unitLabelNl="woorden"
          showWhenOnlyUnspoken={false}
          onStartCatchUp={() => router.push("/lesson/catchup?mode=speaking" as any)}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  scrollContent: {
    ...centeredContentStyle,
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 32,
  },
  scrollContentCompact: {
    paddingTop: 8,
  },
  scrollContentEmpty: {
    flexGrow: 1,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 18,
    gap: 10,
  },
  headerRowCompact: {
    marginBottom: 12,
  },
  headerTitleWrap: {
    flex: 1,
    flexShrink: 1,
    minWidth: 0,
  },
  screenTitle: { fontFamily: "NotoSans-Bold", fontSize: 24 },
  screenSubtitle: {
    fontFamily: "NotoSans-Regular",
    fontSize: 13,
    lineHeight: 18,
    marginTop: 2,
  },
  emptyCenterWrap: {
    flex: 1,
    justifyContent: "center",
    paddingBottom: 48,
  },
  emptyCenterWrapCompact: {
    paddingBottom: 16,
  },
  heroCard: {
    borderRadius: 22,
    padding: 20,
    marginBottom: 14,
    elevation: 4,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
  },
  heroCardCompact: {
    padding: 16,
  },
  heroTopRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
    columnGap: 8,
    rowGap: 6,
  },
  kickerRow: { flexDirection: "row", alignItems: "center", gap: 6, flexShrink: 1, minWidth: 0 },
  heroKicker: {
    fontFamily: "NotoSans-Bold",
    fontSize: 11,
    letterSpacing: 1.1,
    flexShrink: 1,
  },
  heroPill: {
    flexShrink: 0,
  },
  heroTitle: { fontFamily: "NotoSans-Bold", fontSize: 22, marginBottom: 6 },
  heroBody: {
    fontFamily: "NotoSans-Regular",
    fontSize: 13,
    lineHeight: 20,
    marginBottom: 18,
  },
  heroCtaBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 13,
    paddingHorizontal: 18,
    borderRadius: 14,
    gap: 8,
  },
  heroCtaText: {
    fontFamily: "NotoSans-Bold",
    fontSize: 15,
    flexShrink: 1,
    textAlign: "center",
  },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 22,
    alignItems: "center",
    marginBottom: 14,
  },
  cardCompact: {
    padding: 16,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  iconCircleCompact: {
    width: 52,
    height: 52,
    borderRadius: 26,
    marginBottom: 10,
  },
  cardTitle: {
    fontFamily: "NotoSans-Bold",
    fontSize: 19,
    textAlign: "center",
    marginBottom: 8,
  },
  cardTitleCompact: {
    fontSize: 18,
    marginBottom: 6,
  },
  cardBody: {
    fontFamily: "NotoSans-Regular",
    fontSize: 14,
    lineHeight: 21,
    textAlign: "center",
    marginBottom: 20,
  },
  cardBodyCompact: {
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 14,
  },
  primaryBtn: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: 14,
  },
  btnCompact: {
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  btnIcon: {
    flexShrink: 0,
  },
  primaryBtnText: {
    fontFamily: "NotoSans-Bold",
    fontSize: 15,
    flexShrink: 1,
    textAlign: "center",
  },
  struggleCard: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 18,
    borderWidth: 1,
    padding: 15,
    gap: 12,
  },
  struggleIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  struggleTextWrap: { flex: 1, flexShrink: 1, minWidth: 0 },
  struggleTitle: { fontFamily: "NotoSans-Bold", fontSize: 15 },
  struggleSub: { fontFamily: "NotoSans-Regular", fontSize: 12, marginTop: 2, lineHeight: 17 },
});
