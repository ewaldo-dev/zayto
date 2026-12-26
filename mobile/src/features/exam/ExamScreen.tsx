import { useCallback, useMemo } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { AlertTriangle, Lock, ShieldAlert } from "lucide-react-native";
import { useSuryoyeTheme } from "../../theme/colors";
import { centeredContentStyle } from "../../theme/layout";
import { EmptyStateView } from "../../components/suryoye-ui/EmptyStateView";
import { DualScriptText } from "../../components/typography/DualScriptText";
import { SertoTileBuilder } from "../../components/exercises/SertoTileBuilder";
import { PhoneticTypeInput } from "../../components/exercises/PhoneticTypeInput";
import { useKeyboardHeight } from "../../hooks/useKeyboardHeight";
import { examRepository, lessonRepository } from "../../core/db/repositories";
import { navigateBackOrReplace } from "../../engine/backNavigation";
import { getDisplayPhaseNumber, getShortLessonTitle } from "../../engine/learningPathMeta";
import { resolveLearningProgress } from "../../engine/learningProgress";
import { AudioPromptCard } from "../quiz/components/AudioPromptCard";
import { QuizOptionList } from "../quiz/components/QuizOptionList";
import { ExamGateView } from "./components/ExamGateView";
import { ExamReportView } from "./components/ExamReportView";
import { ExamTopBar } from "./components/ExamTopBar";
import { useExamController } from "./hooks/useExamController";
import { useExamProctoring } from "./hooks/useExamProctoring";

export default function ExamScreen() {
  const theme = useSuryoyeTheme();
  const router = useRouter();
  const { key } = useLocalSearchParams<{ key: string }>();
  const examKey = typeof key === "string" ? key : "";

  const ctrl = useExamController(examKey);
  const { isPrivacyShielded, isSplitScreenBlocked } = useExamProctoring({
    active: ctrl.isActive,
    onReplaceCurrentQuestion: ctrl.replaceCurrentQuestion,
    onBackgroundStrike: ctrl.handleBackgroundStrike,
    onConfirmAbort: ctrl.confirmAbort,
  });

  const { keyboardLiftStyle, isKeyboardVisible, onContainerLayout, containerRef } =
    useKeyboardHeight();

  const postPassProgress = useMemo(() => {
    if (!ctrl.evaluation?.passed) return null;
    return resolveLearningProgress(
      lessonRepository.getAllWithProgress(),
      examRepository.getAllResults(),
      examRepository.getActiveSessionSummaries()
    );
  }, [ctrl.evaluation?.passed]);

  const handleBack = useCallback(() => {
    navigateBackOrReplace(router, "/(tabs)/learn");
  }, [router]);

  const openRemediation = () => {
    const target = ctrl.targetLessonId || ctrl.parsed?.targetId || "";
    router.replace({
      pathname: "/lesson/[id]",
      params: { id: target, mode: "remediation", examKey },
    });
  };

  if (ctrl.loading) {
    return (
      <SafeAreaView style={[styles.centerScreen, { backgroundColor: theme.background }]}>
        <ActivityIndicator size="large" color={theme.primaryText} />
      </SafeAreaView>
    );
  }

  if (ctrl.lockMessageNl) {
    return (
      <SafeAreaView
        style={[styles.safeArea, { backgroundColor: theme.background }]}
        edges={["top", "bottom"]}
      >
        <EmptyStateView
          icon={<Lock size={44} color={theme.primaryText} />}
          title="Toets vergrendeld"
          message={ctrl.lockMessageNl}
          onAction={handleBack}
        />
      </SafeAreaView>
    );
  }

  if (ctrl.needsRemediationGate) {
    return (
      <ExamGateView
        examTitle={ctrl.examTitle}
        onStartRemediation={openRemediation}
        onBack={handleBack}
      />
    );
  }

  if (ctrl.evaluation) {
    let nextActionLabel: string | undefined;
    let onNextAction: (() => void) | undefined;

    if (ctrl.evaluation.passed && postPassProgress) {
      const next = postPassProgress.primaryAction;
      if (next?.kind === "phase_exam") {
        const displayPhaseNum = getDisplayPhaseNumber(next.phase.id);
        nextActionLabel = next.needsRemediation
          ? `Oefen fouten → Fasetoets ${displayPhaseNum}`
          : `Start fasetoets ${displayPhaseNum}`;
        onNextAction = () =>
          router.replace(
            next.needsRemediation
              ? {
                  pathname: "/lesson/[id]",
                  params: {
                    id: next.remediationTargetLessonId,
                    mode: "remediation",
                    examKey: next.examKey,
                  },
                }
              : { pathname: "/exam/[key]", params: { key: next.examKey } }
          );
      } else if (next?.kind === "chapter_exam") {
        const shortTitle = getShortLessonTitle(next.lesson.orderIndex, next.lesson.titleNl);
        nextActionLabel = `Hoofdstuktoets → ${shortTitle}`;
        onNextAction = () =>
          router.replace({ pathname: "/exam/[key]", params: { key: next.examKey } });
      } else if (next?.kind === "lesson") {
        const shortTitle = getShortLessonTitle(next.lesson.orderIndex, next.lesson.titleNl);
        nextActionLabel = `Volgende les → ${shortTitle}`;
        onNextAction = () =>
          router.replace({ pathname: "/lesson/[id]", params: { id: next.lesson.id } });
      } else if (next?.kind === "completed") {
        nextActionLabel = "Oefen flashcards";
        onNextAction = () => router.replace("/(tabs)/review");
      }
    }

    return (
      <ExamReportView
        examTitle={ctrl.examTitle}
        evaluation={ctrl.evaluation}
        abortReason={ctrl.abortReason}
        onStartRemediation={openRemediation}
        nextActionLabel={nextActionLabel}
        onNextAction={onNextAction}
        onBack={handleBack}
      />
    );
  }

  const q = ctrl.currentQuestion;
  if (!q) {
    return (
      <SafeAreaView
        style={[styles.safeArea, { backgroundColor: theme.background }]}
        edges={["top", "bottom"]}
      >
        <EmptyStateView message="Kon deze toets niet laden." onAction={handleBack} />
      </SafeAreaView>
    );
  }

  const promptLabels: Record<typeof q.type, string> = {
    serto_only_to_nl: "Lees het Serto en kies de vertaling",
    audio_only: "Luister goed en kies de vertaling",
    dialogue_listen: "Dialoog: wat hoor je?",
    nl_to_surayt_type: "Typ het Surayt-woord",
    serto_tile_build: "Bouw het woord in Serto",
  };

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: theme.background }]}
      edges={isKeyboardVisible ? ["top"] : ["top", "bottom"]}
    >
      <Animated.View
        ref={containerRef}
        collapsable={false}
        style={[styles.container, keyboardLiftStyle]}
        onLayout={onContainerLayout}
      >
        <ExamTopBar
          title={ctrl.examTitle}
          currentQuestion={ctrl.currentIndex + 1}
          totalQuestions={ctrl.questions.length}
          remainingSec={ctrl.remainingSec}
          onAbort={ctrl.confirmAbort}
        />

        {ctrl.warningBanner && (
          <View
            style={[
              styles.warningBanner,
              { backgroundColor: theme.primarySoft, borderColor: theme.error },
            ]}
          >
            <AlertTriangle size={16} color={theme.errorText} />
            <Text selectable={false} style={[styles.warningText, { color: theme.errorText }]}>
              {ctrl.warningBanner}
            </Text>
          </View>
        )}

        <ScrollView
          contentContainerStyle={styles.stageContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <Text selectable={false} style={[styles.promptLabel, { color: theme.textSecondary }]}>
            {promptLabels[q.type]}
          </Text>

          {q.type === "serto_only_to_nl" && (
            <View
              style={[
                styles.stimulusCard,
                {
                  backgroundColor: theme.surfaceElevated,
                  borderColor: theme.border,
                },
              ]}
            >
              <DualScriptText
                serto={q.word.suraytSerto}
                forceMode="serto_only"
                variant="hero"
                bold
                align="center"
              />
            </View>
          )}

          {(q.type === "audio_only" || q.type === "dialogue_listen") && (
            <AudioPromptCard examMode onPlayNormal={ctrl.handlePlayExamAudio} />
          )}

          {q.options.length > 0 && (
            <QuizOptionList
              options={q.options}
              examMode
              onSelect={(opt) => ctrl.submitAnswer(opt.isCorrect)}
            />
          )}

          {q.type === "nl_to_surayt_type" && (
            <PhoneticTypeInput
              key={q.id}
              word={q.word}
              disabled={false}
              examMode
              keepKeyboardOpen={ctrl.questions[ctrl.currentIndex + 1]?.type === "nl_to_surayt_type"}
              onSubmit={(res) => ctrl.submitAnswer(res.isCorrect)}
            />
          )}

          {q.type === "serto_tile_build" && (
            <SertoTileBuilder
              key={q.id}
              word={q.word}
              disabled={false}
              examMode
              extraDistractorTiles={q.extraDistractorTiles}
              onSubmit={(ok) => ctrl.submitAnswer(ok)}
            />
          )}
        </ScrollView>
      </Animated.View>

      {isPrivacyShielded && (
        <View style={[styles.shieldOverlay, { backgroundColor: theme.background }]}>
          <Lock size={36} color={theme.primaryText} />
          <Text style={[styles.shieldTitle, { color: theme.textPrimary }]}>Toets gepauzeerd</Text>
        </View>
      )}

      {isSplitScreenBlocked && (
        <View style={[styles.shieldOverlay, { backgroundColor: theme.background }]}>
          <ShieldAlert size={38} color={theme.errorText} />
          <Text style={[styles.shieldTitle, { color: theme.textPrimary }]}>
            Sluit split-screen om verder te gaan
          </Text>
          <Text style={[styles.shieldSub, { color: theme.textSecondary }]}>
            Tijdens een toets moet Zayto op volledig scherm openstaan.
          </Text>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  centerScreen: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  container: { flex: 1, ...centeredContentStyle },
  warningBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginHorizontal: 18,
    marginBottom: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  warningText: { fontFamily: "NotoSans-Regular", fontSize: 12, flex: 1, lineHeight: 17 },
  stageContent: { paddingHorizontal: 18, paddingTop: 12, paddingBottom: 32 },
  promptLabel: {
    fontFamily: "NotoSans-Bold",
    fontSize: 14,
    textAlign: "center",
    marginBottom: 18,
  },
  stimulusCard: {
    borderRadius: 20,
    borderWidth: 1,
    paddingVertical: 28,
    paddingHorizontal: 20,
    alignItems: "center",
    marginBottom: 20,
  },
  shieldOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
    padding: 28,
    zIndex: 99,
  },
  shieldTitle: { fontFamily: "NotoSans-Bold", fontSize: 20, marginTop: 14, textAlign: "center" },
  shieldSub: {
    fontFamily: "NotoSans-Regular",
    fontSize: 14,
    marginTop: 8,
    textAlign: "center",
    lineHeight: 20,
  },
});
