import { useEffect } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Volume2,
  VolumeX,
  XCircle,
} from "lucide-react-native";
import { useSuryoyeTheme } from "../../theme/colors";
import { SURAYT_FONTS } from "../../theme/typography";
import { ScriptIntroCardView } from "./components/ScriptIntroCardView";
import { ScriptLessonBriefingView } from "./components/ScriptLessonBriefingView";
import { ScriptLessonQuizStage } from "./components/ScriptLessonQuizStage";
import { ScriptLessonSummaryView } from "./components/ScriptLessonSummaryView";
import { ScriptSpeakStage } from "./components/ScriptSpeakStage";
import { useScriptLessonController } from "./hooks/useScriptLessonController";

/**
 * Calm, learner-paced script lesson screen with pre-lesson briefing,
 * safely scrollable stage (preventing header collisions on compact phones),
 * segmented phase progress, 1-tap alphabet overview access, and intro back-browsing.
 */
export default function ScriptLessonScreen() {
  const theme = useSuryoyeTheme();
  const router = useRouter();
  const { id, mode, examKey, skipBriefing } = useLocalSearchParams<{
    id: string;
    mode?: string;
    examKey?: string;
    skipBriefing?: string;
  }>();

  const ctrl = useScriptLessonController({
    id,
    mode,
    examKey,
    skipBriefing: skipBriefing === "1",
  });

  const progressPct = ctrl.showBriefing
    ? 0
    : Math.round(((ctrl.stepIndex + 1) / Math.max(1, ctrl.queue.length)) * 100);
  const animatedProgress = useSharedValue(progressPct);

  useEffect(() => {
    animatedProgress.value = withTiming(progressPct, {
      duration: 260,
      easing: Easing.out(Easing.cubic),
    });
  }, [progressPct, animatedProgress]);

  const progressFillStyle = useAnimatedStyle(() => ({
    width: `${animatedProgress.value}%`,
  }));

  const handleExit = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.replace("/(tabs)" as any);
  };

  if (!ctrl.deck) {
    return (
      <SafeAreaView
        style={[styles.safeArea, { backgroundColor: theme.background }]}
        edges={["top", "bottom"]}
      >
        <View style={styles.emptyWrap}>
          <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
            Schriftles niet gevonden.
          </Text>
          <Pressable
            onPress={handleExit}
            style={[styles.primaryBtn, { backgroundColor: theme.primary }]}
          >
            <Text style={styles.primaryBtnText}>Terug</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  if (ctrl.summaryMeta) {
    return (
      <SafeAreaView
        style={[styles.safeArea, { backgroundColor: theme.background }]}
        edges={["top", "bottom"]}
      >
        <ScriptLessonSummaryView
          lessonTitleNl={ctrl.deck.lesson.dashboardTitleNl}
          summaryMeta={ctrl.summaryMeta}
          isRemediationMode={ctrl.isRemediationMode}
          isWeakMode={ctrl.isWeakMode}
          isSpeakingCatchUpMode={ctrl.isSpeakingCatchUpMode}
          nextScriptLesson={ctrl.nextScriptLesson}
          onStartPhaseExam={() => router.replace("/alphabet/exam?mode=phase" as any)}
          onOpenNextLesson={(nextId) => router.replace(`/alphabet/lesson/${nextId}` as any)}
          onPracticeDeferred={() =>
            router.replace(
              "/alphabet/lesson/script_01_letters_a?mode=speaking&skipBriefing=1" as any
            )
          }
          onRestart={ctrl.handleRestart}
          onBack={handleExit}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: theme.background }]}
      edges={["top", "bottom"]}
    >
      {/* 1. Calm 3-Element Tunnel-Vision Top Bar: Back + Smooth Animated Bar + Neutral Mute */}
      <View style={styles.topBar}>
        <Pressable onPress={handleExit} hitSlop={10} accessibilityLabel="Sluiten">
          <ArrowLeft size={22} color={theme.textPrimary} />
        </Pressable>

        <View
          style={[styles.progressTrack, { backgroundColor: theme.border }]}
          accessibilityRole="progressbar"
          accessibilityValue={{ min: 0, max: 100, now: progressPct }}
        >
          <Animated.View
            style={[styles.progressFill, { backgroundColor: theme.primary }, progressFillStyle]}
          />
        </View>

        <Pressable
          onPress={ctrl.toggleSilent}
          hitSlop={8}
          accessibilityRole="switch"
          accessibilityState={{ checked: !ctrl.silentMode }}
          accessibilityLabel={ctrl.silentMode ? "Geluid aanzetten" : "Stil oefenen aanzetten"}
          style={[
            styles.mutePill,
            {
              backgroundColor: ctrl.silentMode ? theme.surfaceElevated : theme.surface,
              borderColor: theme.border,
            },
          ]}
        >
          {ctrl.silentMode ? (
            <VolumeX size={14} color={theme.textMuted} />
          ) : (
            <Volume2 size={14} color={theme.textSecondary} />
          )}
          <Text
            style={[
              styles.mutePillText,
              { color: ctrl.silentMode ? theme.textMuted : theme.textSecondary },
            ]}
          >
            {ctrl.silentMode ? "Stil" : "Geluid"}
          </Text>
        </Pressable>
      </View>

      {/* 2. Briefing OR Safely Scrollable Lesson Stage */}
      {ctrl.showBriefing ? (
        <ScriptLessonBriefingView
          lesson={ctrl.deck.lesson}
          introCards={ctrl.deck.introCards}
          autoPlayAudio={ctrl.autoPlayAudio}
          speakingMode={ctrl.speakingMode}
          speakStepCount={ctrl.deck.speakPrompts.length}
          totalTargetCount={ctrl.deck.introCards.length}
          hasSpeakingSupport={ctrl.hasSpeakingSupport}
          onToggleAutoPlay={ctrl.toggleAutoPlay}
          onSelectSpeakingMode={ctrl.selectSpeakingMode}
          onStart={ctrl.handleStartFromBriefing}
        />
      ) : (
        <>
          <ScrollView
            style={styles.stageScroll}
            contentContainerStyle={styles.stageContent}
            showsVerticalScrollIndicator={false}
          >
            {ctrl.activeStep?.kind === "intro" ? (
              <ScriptIntroCardView
                card={ctrl.activeStep.card}
                joiningIndex={ctrl.joiningIndex}
                visitedJoiningIndices={ctrl.visitedJoiningIndices}
                onSelectJoiningIndex={ctrl.handleSelectJoiningIndex}
              />
            ) : ctrl.activeStep?.kind === "quiz" ? (
              <ScriptLessonQuizStage
                question={ctrl.activeStep.question}
                isRetry={ctrl.activeStep.isRetry}
                selectedId={ctrl.selectedId}
                onSelectOption={ctrl.handleSelectOption}
              />
            ) : ctrl.activeStep?.kind === "speak" ? (
              <ScriptSpeakStage
                key={ctrl.activeStep.prompt.id}
                prompt={ctrl.activeStep.prompt}
                silentMode={ctrl.silentMode || ctrl.sessionSpeakingMuted}
                silentCheck={ctrl.activeSilentCheck}
                spokenCountThisRun={ctrl.spokenCountThisRun}
                onComplete={ctrl.handleCompleteSpeakStep}
                onMuteSpeakingSession={ctrl.handleMuteSpeakingSession}
              />
            ) : null}
          </ScrollView>

          {/* 3. Fixed Bottom Action Dock */}
          {ctrl.activeStep?.kind !== "speak" && (
            <View style={[styles.bottomDock, { borderTopColor: theme.border }]}>
              {ctrl.activeStep?.kind === "intro" ? (
                <View style={styles.introDockRow}>
                  {ctrl.canGoBackIntro && (
                    <Pressable
                      onPress={ctrl.handleStepBack}
                      accessibilityRole="button"
                      style={({ pressed }) => [
                        styles.backStepBtn,
                        {
                          backgroundColor: theme.surfaceElevated,
                          borderColor: theme.border,
                          opacity: pressed ? 0.8 : 1,
                        },
                      ]}
                    >
                      <ArrowLeft size={16} color={theme.textPrimary} />
                      <Text style={[styles.backStepText, { color: theme.textPrimary }]}>
                        Vorige
                      </Text>
                    </Pressable>
                  )}
                  <Pressable
                    onPress={ctrl.handleAdvance}
                    style={({ pressed }) => [
                      styles.dockPrimaryBtn,
                      styles.dockPrimaryFlex,
                      { backgroundColor: theme.primary, opacity: pressed ? 0.86 : 1 },
                    ]}
                  >
                    <Text style={styles.primaryBtnText}>{ctrl.introCtaLabel}</Text>
                    {!ctrl.introCtaIsJoiningStep && <ArrowRight size={17} color="#FFFFFF" />}
                  </Pressable>
                </View>
              ) : ctrl.activeStep?.kind === "quiz" && ctrl.selectedId !== null ? (
                (() => {
                  const quizQuestion = ctrl.activeStep.question;
                  const isCorrectAnswer = ctrl.selectedId === quizQuestion.correctOptionId;
                  return (
                    <View style={styles.feedbackDock}>
                      <View
                        style={[
                          styles.feedbackBanner,
                          {
                            backgroundColor: isCorrectAnswer ? theme.oliveSoft : theme.primarySoft,
                            borderColor: isCorrectAnswer ? theme.olive : theme.error,
                          },
                        ]}
                      >
                        {isCorrectAnswer ? (
                          <CheckCircle2 size={18} color={theme.olive} />
                        ) : (
                          <XCircle size={18} color={theme.error} />
                        )}
                        <Text
                          style={[styles.feedbackLine, { color: theme.textPrimary }]}
                          numberOfLines={2}
                        >
                          {quizQuestion.explanationNl}
                        </Text>
                      </View>
                      <Pressable
                        onPress={ctrl.handleAdvance}
                        style={({ pressed }) => [
                          styles.dockPrimaryBtn,
                          {
                            backgroundColor: isCorrectAnswer ? theme.olive : theme.primary,
                            opacity: pressed ? 0.86 : 1,
                          },
                        ]}
                      >
                        <Text style={styles.primaryBtnText}>
                          {ctrl.stepIndex + 1 >= ctrl.queue.length
                            ? "Bekijk resultaat"
                            : "Volgende"}
                        </Text>
                        <ArrowRight size={17} color="#FFFFFF" />
                      </Pressable>
                    </View>
                  );
                })()
              ) : (
                <View style={styles.dockHintWrap}>
                  <Text style={[styles.dockHintText, { color: theme.textMuted }]}>
                    Kies het juiste antwoord
                  </Text>
                </View>
              )}
            </View>
          )}
        </>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 14,
  },
  progressTrack: {
    flex: 1,
    height: 7,
    borderRadius: 999,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 999,
  },
  mutePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    height: 32,
    paddingHorizontal: 10,
    borderRadius: 999,
    borderWidth: 1,
  },
  mutePillText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11,
  },
  stageScroll: { flex: 1 },
  stageContent: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 18,
    paddingVertical: 18,
  },
  bottomDock: {
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  introDockRow: { flexDirection: "row", gap: 10 },
  backStepBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  backStepText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 14 },
  dockPrimaryFlex: { flex: 1 },
  dockPrimaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 20,
    width: "100%",
  },
  feedbackDock: { gap: 10 },
  feedbackBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  feedbackLine: {
    flex: 1,
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
    lineHeight: 18,
  },
  dockHintWrap: { height: 48, alignItems: "center", justifyContent: "center" },
  dockHintText: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 13 },
  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 14,
    paddingVertical: 13,
    paddingHorizontal: 20,
    width: "100%",
    maxWidth: 320,
  },
  primaryBtnText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 15, color: "#FFFFFF" },
  emptyWrap: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
    gap: 14,
  },
  emptyText: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 15 },
});
