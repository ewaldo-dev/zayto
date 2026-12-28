import { useCallback, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { AlertCircle, ArrowRight, Volume2, VolumeX } from "lucide-react-native";
import { useSuryoyeTheme } from "../../theme/colors";
import { centeredContentStyle, COMPACT_HEIGHT_BREAKPOINT } from "../../theme/layout";
import { CARD_SHADOW, LETTER_SPACING, RADII } from "../../theme/tokens";
import { preventOrphanWrap } from "../../theme/typography";
import { triggerImpactHaptic, triggerSelectionHaptic } from "../../core/utils/hapticsUtils";
import { updateUserPreferences } from "../../core/preferences/userPreferencesActions";
import { useAppStore } from "../../store/useAppStore";
import {
  analyticsRepository,
  examRepository,
  speakingProgressRepository,
  SpeakingSummary,
  studyContentRepository,
  VocabularyBreakdown,
} from "../../core/db/repositories";
import { Pill } from "@suryoye-ui";
import { SpeakingQueueBanner } from "../../components/exercises/SpeakingQueueBanner";
import { syncUserStatsFromDb } from "../../engine/tracker";
import { resolveScriptPhaseSummary } from "../alphabet/engine/scriptCurriculum";
import { SCRIPT_PHASE_EXAM_KEY } from "../alphabet/engine/scriptExamEngine";
import { ReviewEmptyStateCard } from "./components/ReviewEmptyStateCard";
import { ReviewCaughtUpCard, ReviewDueHeroCard } from "./components/ReviewLobbyStatusCards";
import { buildReviewLobbyViewModel } from "./reviewLobbyModel";
import { resolvePlannedReviewCounts } from "./model/reviewDueModel";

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
  const wordUnit = learnedCount === 1 ? "geleerd woord" : "geleerde woorden";
  const scriptUnit = state.scriptLearnedCount === 1 ? "teken" : "tekens";
  const caughtUpBody = preventOrphanWrap(
    learnedCount > 0 && state.scriptLearnedCount > 0
      ? `${learnedCount} ${wordUnit} en ${state.scriptLearnedCount} ${scriptUnit} zitten fris in je geheugen.`
      : learnedCount === 1
        ? "Je geleerde woord zit fris in je geheugen."
        : learnedCount > 0
          ? `Al je ${learnedCount} geleerde woorden zitten fris in je geheugen.`
          : state.scriptLearnedCount === 1
            ? "Je geoefende teken zit fris in je geheugen."
            : `Al je ${state.scriptLearnedCount} geoefende tekens zitten fris in je geheugen.`
  );
  const heroBody =
    planned.wordCount > 0 && planned.scriptCount > 0
      ? "Korte ronde uit je geleerde woorden en geoefende tekens. Je kunt op elk moment veilig stoppen."
      : planned.scriptCount > 0
        ? "Korte ronde uit je geoefende tekens. Je kunt op elk moment veilig stoppen."
        : "Korte ronde van maximaal 10 kaarten uit je geleerde woorden. Je kunt op elk moment veilig stoppen.";

  const startSession = (mode: "due" | "early" | "struggle") => {
    triggerImpactHaptic("light");
    const silentParam = reviewSilentMode ? "1" : "0";
    router.push({
      pathname: "/review-session",
      params: { mode, silent: silentParam },
    });
  };

  const toggleSilentMode = () => {
    if (
      !updateUserPreferences({
        reviewSilentMode: !useAppStore.getState().reviewSilentMode,
      })
    ) {
      return;
    }
    triggerSelectionHaptic();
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
        <View style={[styles.headerBlock, isCompactHeight && styles.headerBlockCompact]}>
          <View style={styles.headerRow}>
            <Text style={[styles.screenTitle, { color: theme.textPrimary }]}>Oefenen</Text>

            {vm.showSoundToggle && (
              <Pill
                testID="review-sound-pill"
                label={reviewSilentMode ? "Stil oefenen" : "Geluid aan"}
                tone={reviewSilentMode ? "primary" : "elevated"}
                size="md"
                bordered
                onPress={toggleSilentMode}
                accessibilityRole="switch"
                checked={!reviewSilentMode}
                leadingIcon={
                  reviewSilentMode ? (
                    <VolumeX size={15} color={theme.primaryText} />
                  ) : (
                    <Volume2 size={15} color={theme.textSecondary} />
                  )
                }
              />
            )}
          </View>
          <Text style={[styles.screenSubtitle, { color: theme.textSecondary }]}>
            {vm.headerSubtitle}
          </Text>
        </View>

        {totalDueCount > 0 ? (
          <ReviewDueHeroCard
            wordDueCount={wordDueCount}
            scriptDueCount={scriptDueCount}
            plannedWordCount={planned.wordCount}
            plannedScriptCount={planned.scriptCount}
            heroBody={heroBody}
            compact={isCompactHeight}
            onStartDue={() => startSession("due")}
          />
        ) : vm.isCaughtUp ? (
          <ReviewCaughtUpCard
            caughtUpBody={caughtUpBody}
            learnedCount={learnedCount}
            earlyRoundSize={earlyRoundSize}
            compact={isCompactHeight}
            onStartEarly={() => startSession("early")}
            onPracticeAlphabet={() => router.push("/alphabet/practice")}
          />
        ) : (
          <View style={[styles.emptyCenterWrap, isCompactHeight && styles.emptyCenterWrapCompact]}>
            <ReviewEmptyStateCard
              copy={vm.emptyCopy}
              compact={isCompactHeight}
              onGoToLearnPath={() => {
                triggerImpactHaptic("light");
                router.push("/(tabs)/learn");
              }}
            />
          </View>
        )}

        {state.struggleCount > 0 && (
          <Pressable
            accessibilityRole="button"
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
          onStartCatchUp={() =>
            router.push({
              pathname: "/lesson/[id]",
              params: { id: "catchup", mode: "speaking" },
            })
          }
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
  headerBlock: {
    marginBottom: 18,
  },
  headerBlockCompact: {
    marginBottom: 12,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 10,
  },
  screenTitle: {
    fontFamily: "NotoSans-Bold",
    fontSize: 24,
    letterSpacing: LETTER_SPACING.screenTitle,
    flexShrink: 1,
  },
  screenSubtitle: {
    fontFamily: "NotoSans-Regular",
    fontSize: 13,
    lineHeight: 18,
    marginTop: 4,
  },
  emptyCenterWrap: {
    flex: 1,
    justifyContent: "center",
    paddingBottom: 48,
  },
  emptyCenterWrapCompact: {
    paddingBottom: 16,
  },
  struggleCard: {
    ...CARD_SHADOW,
    flexDirection: "row",
    alignItems: "center",
    borderRadius: RADII.card,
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
