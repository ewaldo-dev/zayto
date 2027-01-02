import { useCallback, useMemo } from "react";
import { Keyboard, ScrollView, StyleSheet, Text } from "react-native";
import Animated from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Lock } from "lucide-react-native";
import { useSuryoyeTheme } from "../../theme/colors";
import { centeredContentStyle } from "../../theme/layout";
import { SURAYT_FONTS } from "../../theme/typography";
import { EmptyStateView } from "@suryoye-ui";
import { SertoTileBuilder } from "../../components/exercises/SertoTileBuilder";
import { PhoneticTypeInput } from "../../components/exercises/PhoneticTypeInput";
import { useKeyboardHeight } from "../../hooks/useKeyboardHeight";
import { useRootBackFallback } from "../../hooks/useRootBackFallback";
import { learningStartRepository } from "../../core/db/repositories";
import { suraytAudio } from "../../engine/audio";
import { navigateBackOrReplace } from "../../engine/backNavigation";
import type { GeneratedExam } from "../../engine/examEngine";
import {
  getDisplayPhaseNumber,
  getLearningPath,
  getShortLessonTitle,
  isPhaseBeforeStart,
} from "../../engine/learningPathMeta";
import type { LearningProgressSnapshot } from "../../engine/learningProgress";
import { readLearningProgress } from "../../engine/learningProgressReader";
import { AudioPromptCard } from "../quiz/components/AudioPromptCard";
import { ScriptQuizStage } from "../quiz/components/ScriptQuizStage";
import { QuizOptionList } from "../quiz/components/QuizOptionList";
import { WordQuizStimulus } from "../quiz/components/WordQuizStimulus";
import { getWordQuizPromptLabel } from "../quiz/model/quizPromptLabels";
import { ExamGateView } from "./components/ExamGateView";
import { ExamReportView } from "./components/ExamReportView";
import { ExamShieldOverlay } from "./components/ExamShieldOverlay";
import { ExamTopBar } from "./components/ExamTopBar";
import { ExamWarningBanner } from "./components/ExamWarningBanner";
import { useExamController } from "./hooks/useExamController";
import { useExamProctoring } from "./hooks/useExamProctoring";
import { useAppStore } from "../../store/useAppStore";
import { buildPhaseExamResultNoteNl } from "./model/examEntryModel";

interface ExamScreenProps {
  entryProgress?: LearningProgressSnapshot;
  /** The exam that the start screen described. */
  prepared?: GeneratedExam;
}

export default function ExamScreen({ entryProgress, prepared }: ExamScreenProps) {
  const checksSkippedWords = useAppStore((s) => s.skippedWordCheck);
  const theme = useSuryoyeTheme();
  const router = useRouter();
  const { key } = useLocalSearchParams<{ key: string }>();
  const examKey = typeof key === "string" ? key : "";

  const ctrl = useExamController(examKey, entryProgress, prepared);

  const handleShieldActivated = useCallback(() => {
    Keyboard.dismiss();
    suraytAudio.stop();
  }, []);

  const { isPrivacyShielded, isSplitScreenBlocked } = useExamProctoring({
    active: ctrl.isActive,
    onReplaceCurrentQuestion: ctrl.replaceCurrentQuestion,
    onBackgroundStrike: ctrl.handleBackgroundStrike,
    onConfirmAbort: ctrl.confirmAbort,
    onShieldActivated: handleShieldActivated,
    onShieldDismissed: ctrl.handleShieldDismissed,
    onInitialSplitBlocked: ctrl.markPendingTimerReset,
  });

  const { keyboardLiftStyle, isKeyboardVisible, onContainerLayout, containerRef } =
    useKeyboardHeight();

  const postPassProgress = useMemo(() => {
    if (!ctrl.evaluation?.passed || !ctrl.outcomePersisted) return null;
    return readLearningProgress();
  }, [ctrl.evaluation?.passed, ctrl.outcomePersisted]);

  const handleBack = useCallback(() => {
    navigateBackOrReplace(router, "/(tabs)/learn");
  }, [router]);

  // A running exam has its own back lock, which asks before it stops.
  useRootBackFallback(!ctrl.isActive, handleBack);

  const openRemediation = () => {
    const target = ctrl.targetLessonId || ctrl.parsed?.targetId || "";
    router.replace({
      pathname: "/lesson/[id]",
      params: { id: target, mode: "remediation", examKey },
    });
  };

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
    const phases = postPassProgress?.phases ?? [];
    const examPhase = phases.find((p) => p.phaseExamKey === examKey) ?? null;
    const isFailedRepeat = ctrl.isRepeat && !ctrl.evaluation.passed;
    const wasBeforeStart =
      examPhase !== null &&
      getLearningPath().previousPath !== null &&
      isPhaseBeforeStart(examPhase.phase.id, learningStartRepository.getStartPhaseId());
    const resultNoteNl = isFailedRepeat
      ? "Je eerdere resultaat blijft staan."
      : ctrl.parsed?.examType === "phase"
        ? buildPhaseExamResultNoteNl(
            ctrl.evaluation.passed,
            examPhase,
            examPhase !== null && examPhase === phases[phases.length - 1],
            checksSkippedWords,
            wasBeforeStart
          )
        : undefined;
    let nextActionLabel: string | undefined;
    let onNextAction: (() => void) | undefined;

    if (ctrl.evaluation.passed && postPassProgress) {
      const next = postPassProgress.primaryAction;
      if (next?.kind === "phase_exam") {
        const displayPhaseNum = getDisplayPhaseNumber(next.phase.id);
        nextActionLabel = next.needsRemediation
          ? `Oefen fouten voor Fasetoets ${displayPhaseNum}`
          : `Start Fasetoets ${displayPhaseNum}`;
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
        const shortTitle = getShortLessonTitle(next.lesson.titleNl);
        nextActionLabel = `Hoofdstuktoets: ${shortTitle}`;
        onNextAction = () =>
          router.replace({ pathname: "/exam/[key]", params: { key: next.examKey } });
      } else if (next?.kind === "lesson") {
        const shortTitle = getShortLessonTitle(next.lesson.titleNl);
        nextActionLabel = `Volgende les: ${shortTitle}`;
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
        examLevel={ctrl.examLevel}
        canChangeExamLevel={ctrl.canChangeExamLevel}
        isOutcomeSaved={ctrl.outcomePersisted}
        abortReason={ctrl.abortReason}
        noteNl={resultNoteNl}
        onStartRemediation={isFailedRepeat ? undefined : openRemediation}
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

  const promptLabel =
    q.type === "letter_to_sound" ? null : getWordQuizPromptLabel({ type: q.type, examMode: true });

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
          startedAt={ctrl.startedAt}
          timeLimitSec={ctrl.timeLimitSec}
          active={ctrl.isActive}
          leaveWarnings={ctrl.leaveWarnings}
          onAbort={ctrl.confirmAbort}
        />

        {ctrl.warningBanner && (
          <ExamWarningBanner message={ctrl.warningBanner} style={styles.warningBanner} />
        )}

        <ScrollView
          contentContainerStyle={styles.stageContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {promptLabel && (
            <Text selectable={false} style={[styles.promptLabel, { color: theme.textSecondary }]}>
              {promptLabel}
            </Text>
          )}

          {q.type === "letter_to_sound" && (
            <ScriptQuizStage
              question={q.quiz}
              selectedId={null}
              examMode
              onSelectOption={(id) => ctrl.submitAnswer(id === q.quiz.correctOptionId)}
              onPlayAudio={() => undefined}
            />
          )}

          {q.type === "serto_only_to_nl" && (
            <WordQuizStimulus
              mode="serto_only_to_nl"
              scriptContext="force_serto"
              word={q.word}
              examMode
            />
          )}

          {(q.type === "audio_only" || q.type === "dialogue_listen") && (
            <AudioPromptCard
              examMode
              itemId={q.type === "dialogue_listen" ? q.sentence.id : q.word.id}
              onPlayNormal={ctrl.handlePlayExamAudio}
            />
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
              isKeyboardVisible={isKeyboardVisible}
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

      <ExamShieldOverlay
        isPrivacyShielded={isPrivacyShielded}
        isSplitScreenBlocked={isSplitScreenBlocked}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  container: { flex: 1, ...centeredContentStyle },
  warningBanner: {
    marginHorizontal: 18,
    marginTop: 8,
    marginBottom: 4,
  },
  stageContent: { paddingHorizontal: 18, paddingTop: 12, paddingBottom: 32 },
  promptLabel: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 14,
    textAlign: "center",
    marginBottom: 18,
  },
});
