import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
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
          nextScriptLesson={ctrl.nextScriptLesson}
          onStartPhaseExam={() => router.replace("/alphabet/exam?mode=phase" as any)}
          onOpenNextLesson={(nextId) => router.replace(`/alphabet/lesson/${nextId}` as any)}
          onRestart={ctrl.handleRestart}
          onBack={handleExit}
        />
      </SafeAreaView>
    );
  }

  const introCtaLabel = ctrl.nextStep?.kind === "quiz" ? "Oefen nu" : "Volgende";

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: theme.background }]}
      edges={["top", "bottom"]}
    >
      {/* 1. Compact Top Bar: Back + Segmented Phase Progress + Alphabet Overview + Mute */}
      <View style={[styles.topBar, { borderBottomColor: theme.border }]}>
        <Pressable onPress={handleExit} hitSlop={10} accessibilityLabel="Sluiten">
          <ArrowLeft size={22} color={theme.textPrimary} />
        </Pressable>

        <View style={styles.progressTrackWrap}>
          <View style={styles.titleMetaRow}>
            <Text style={[styles.topLessonTitle, { color: theme.textPrimary }]} numberOfLines={1}>
              {ctrl.deck.lesson.dashboardTitleNl}
            </Text>
            {!ctrl.showBriefing && (
              <Text style={[styles.phaseLabel, { color: theme.primary }]}>{ctrl.phaseLabelNl}</Text>
            )}
          </View>
          <View style={styles.segmentRow}>
            {ctrl.queue.map((step, idx) => {
              const isDone = !ctrl.showBriefing && idx < ctrl.stepIndex;
              const isCurrent = !ctrl.showBriefing && idx === ctrl.stepIndex;
              const fill = isDone
                ? theme.olive
                : isCurrent
                  ? theme.primary
                  : step.kind === "quiz"
                    ? theme.goldSoft
                    : theme.border;
              return <View key={idx} style={[styles.segment, { backgroundColor: fill }]} />;
            })}
          </View>
        </View>

        <Pressable
          onPress={() => router.push("/alphabet" as any)}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel="Open volledig alfabetoverzicht"
          style={[styles.iconPill, { backgroundColor: theme.surface, borderColor: theme.border }]}
        >
          <BookOpen size={14} color={theme.textSecondary} />
          <Text style={[styles.iconPillText, { color: theme.textSecondary }]}>Overzicht</Text>
        </Pressable>

        <Pressable
          onPress={ctrl.toggleSilent}
          hitSlop={6}
          accessibilityRole="switch"
          accessibilityState={{ checked: !ctrl.silentMode }}
          accessibilityLabel={ctrl.silentMode ? "Geluid aanzetten" : "Stil oefenen aanzetten"}
          style={[styles.muteBtn, { backgroundColor: theme.surface, borderColor: theme.border }]}
        >
          {ctrl.silentMode ? (
            <VolumeX size={15} color={theme.textMuted} />
          ) : (
            <Volume2 size={15} color={theme.primary} />
          )}
        </Pressable>
      </View>

      {/* 2. Briefing OR Safely Scrollable Lesson Stage */}
      {ctrl.showBriefing ? (
        <ScriptLessonBriefingView
          lesson={ctrl.deck.lesson}
          introCards={ctrl.deck.introCards}
          autoPlayAudio={ctrl.autoPlayAudio}
          onToggleAutoPlay={ctrl.toggleAutoPlay}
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
              <ScriptIntroCardView card={ctrl.activeStep.card} />
            ) : ctrl.activeStep?.kind === "quiz" ? (
              <ScriptLessonQuizStage
                question={ctrl.activeStep.question}
                isRetry={ctrl.activeStep.isRetry}
                selectedId={ctrl.selectedId}
                onSelectOption={ctrl.handleSelectOption}
              />
            ) : null}
          </ScrollView>

          {/* 3. Fixed Bottom Action Dock */}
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
                    <Text style={[styles.backStepText, { color: theme.textPrimary }]}>Vorige</Text>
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
                  <Text style={styles.primaryBtnText}>{introCtaLabel}</Text>
                  <ArrowRight size={17} color="#FFFFFF" />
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
                        {ctrl.stepIndex + 1 >= ctrl.queue.length ? "Bekijk resultaat" : "Volgende"}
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
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  progressTrackWrap: { flex: 1, gap: 5 },
  titleMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6,
  },
  topLessonTitle: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 13, flexShrink: 1 },
  phaseLabel: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 11 },
  segmentRow: { flexDirection: "row", gap: 3, height: 6 },
  segment: { flex: 1, borderRadius: 3 },
  iconPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  iconPillText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 11 },
  muteBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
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
