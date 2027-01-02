import React, { useCallback } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Layers, Leaf } from "lucide-react-native";
import {
  BottomDock,
  EmptyStateView,
  OliveCelebration,
  ResultHero,
  ResultSummaryLayout,
  SessionTopBar,
  SummaryStatTile,
  SurfaceCard,
  SuryoyeButton,
} from "@suryoye-ui";
import { BoundAudioIconButton } from "../../components/audio/BoundAudioIconButton";
import { suraytAudio } from "../../engine/audio";
import { navigateBackOrReplace } from "../../engine/backNavigation";
import { cleanLatinDisplay, cleanSertoDisplay } from "../../engine/suraytLinguistics";
import { useKeyboardHeight } from "../../hooks/useKeyboardHeight";
import { useLeaveSession } from "../../hooks/useLeaveSession";
import { useSessionExitGuard } from "../../hooks/useSessionExitGuard";
import { useSuryoyeTheme } from "../../theme/colors";
import { centeredContentStyle } from "../../theme/layout";
import { getSertoTextStyle, padSertoText, SURAYT_FONTS } from "../../theme/typography";
import { useSessionCelebration } from "../post-session/hooks/useSessionCelebration";
import { QuizFeedbackDock } from "../quiz/components/QuizFeedbackDock";
import type { AnswerDetail, AnswerNote } from "../quiz/model/quizFeedbackSolution";
import { ParadigmGrammarSheet } from "./components/ParadigmGrammarSheet";
import { ParadigmGrammarStage } from "./components/ParadigmGrammarStage";
import { ParadigmOverviewStage } from "./components/ParadigmOverviewStage";
import { ParadigmQuestionStage } from "./components/ParadigmQuestionStage";
import { ParadigmSpeakStage } from "./components/ParadigmSpeakStage";
import { useParadigmPracticeController } from "./hooks/useParadigmPracticeController";
import { buildErrorContrastRuleNl } from "./model/paradigmGrammarCards";
import { formatParadigmWrongFeedbackNl } from "./model/paradigmLessonBuilder";
import { formatParadigmTenseNl } from "./model/paradigmModel";

const CONTEXT_SERTO_STYLE = getSertoTextStyle("md", false);

export default function ParadigmPracticeScreen() {
  const theme = useSuryoyeTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const paradigmId = typeof params.id === "string" ? params.id : undefined;

  const ctrl = useParadigmPracticeController(paradigmId);
  const { olive } = useSessionCelebration({ sessionXp: ctrl.sessionXp });
  const { keyboardLiftStyle, isKeyboardVisible, onContainerLayout, containerRef } =
    useKeyboardHeight();

  const handleExit = useCallback(() => {
    navigateBackOrReplace(router, "/(tabs)/dictionary");
  }, [router]);

  const leaveSession = useLeaveSession(ctrl.sessionSoFar, handleExit);
  const exitGuard = useSessionExitGuard({
    enabled: ctrl.hasProgress && ctrl.state.phase !== "completed",
    title: "Oefening stoppen?",
    message: "Je voortgang voor dit rijtje wordt pas opgeslagen als je de les afrondt.",
    onConfirmExit: leaveSession,
  });

  if (!ctrl.plan) {
    return (
      <SafeAreaView
        style={[styles.safeArea, { backgroundColor: theme.background }]}
        edges={["top", "bottom"]}
      >
        <EmptyStateView
          message="Dit rijtje is nog niet compleet om te oefenen."
          actionLabel="Terug"
          onAction={handleExit}
        />
      </SafeAreaView>
    );
  }

  const { entry, contextExample } = ctrl.plan;
  const tenseNl = formatParadigmTenseNl(entry.paradigm.tense);

  if (ctrl.state.phase === "completed") {
    const earned = ctrl.lessonOutcome.isEarned;
    const contextSerto = contextExample
      ? padSertoText(cleanSertoDisplay(contextExample.sentence.suraytSerto))
      : "";

    return (
      <ResultSummaryLayout
        testID="paradigm-practice-summary"
        hero={
          <ResultHero
            icon={
              earned ? <OliveCelebration {...olive} /> : <Leaf size={38} color={theme.oliveText} />
            }
            title={earned ? "Rijtje geoefend!" : "Rijtje afgerond"}
            subtitle={
              tenseNl
                ? `${entry.paradigm.nameNl} (${tenseNl.toLowerCase()})`
                : entry.paradigm.nameNl
            }
          />
        }
        stats={
          <View style={styles.statsRow}>
            <SummaryStatTile label="Goed" value={`${ctrl.accuracyPct}%`} />
            <SummaryStatTile label="Verdiend" value={`+${ctrl.sessionXp} XP`} />
          </View>
        }
        progress={
          <View style={styles.summaryCards}>
            <SurfaceCard tone="surface" padding="md" style={styles.srsCardNotice}>
              <View style={styles.srsNoticeRow}>
                <Layers size={18} color={theme.oliveText} />
                <View style={styles.srsNoticeTextCol}>
                  <Text style={[styles.srsNoticeTitle, { color: theme.textPrimary }]}>
                    1 herhaalkaart toegevoegd aan Oefenen
                  </Text>
                  <Text style={[styles.srsNoticeSub, { color: theme.textSecondary }]}>
                    Dit rijtje komt op het juiste moment terug met wisselende vragen.
                  </Text>
                </View>
              </View>
            </SurfaceCard>

            {contextExample && (
              <SurfaceCard tone="elevated" padding="md" style={styles.contextCard}>
                <View style={styles.contextHeader}>
                  <Text style={[styles.contextLabel, { color: theme.textMuted }]}>
                    In een echte zin
                  </Text>
                  <BoundAudioIconButton
                    itemId={contextExample.sentence.id}
                    size="sm"
                    accessibilityLabel="Beluister voorbeeldzin"
                    stopAccessibilityLabel="Stop voorbeeldzin"
                    onPress={() => {
                      suraytAudio.togglePronunciation(
                        contextExample.sentence.id,
                        contextExample.sentence.audioUrl,
                        1.0,
                        contextExample.sentence.audioAltUrl
                      );
                    }}
                  />
                </View>
                {ctrl.scriptMode !== "latin_only" && contextSerto.length > 0 && (
                  <Text
                    style={[CONTEXT_SERTO_STYLE, styles.contextSerto, { color: theme.textPrimary }]}
                  >
                    {contextSerto}
                  </Text>
                )}
                <Text style={[styles.contextLatin, { color: theme.textSecondary }]}>
                  {cleanLatinDisplay(contextExample.sentence.suraytLat)}
                </Text>
                <Text style={[styles.contextNl, { color: theme.textPrimary }]}>
                  {contextExample.sentence.translationNl}
                </Text>
              </SurfaceCard>
            )}
          </View>
        }
        actions={
          <SuryoyeButton
            testID="paradigm-summary-done-btn"
            label="Klaar"
            variant="primary"
            onPress={handleExit}
          />
        }
      />
    );
  }

  const step = ctrl.currentStep;
  const feedback = ctrl.state.feedback;
  const questionFeedbackSolution: AnswerDetail | null =
    step?.kind === "question" && feedback && !feedback.isCorrect
      ? {
          serto: step.targetForm.suraytSerto,
          latin: cleanLatinDisplay(step.targetForm.suraytLat),
          mode: ctrl.scriptMode === "latin_only" ? "latin_only" : "dual",
        }
      : null;
  const questionFeedbackNote: AnswerNote | null =
    feedback?.isCorrect && feedback.verdict === "almost"
      ? { verdictNl: "Bijna exact!" }
      : null;
  const wrongHintLine =
    step?.kind === "question" && feedback && !feedback.isCorrect
      ? [
          feedback.verdict === "wrong_person"
            ? formatParadigmWrongFeedbackNl(
                "wrong_person",
                step.targetForm,
                feedback.matchedOtherForm,
                feedback.matchedOtherTense,
                entry.paradigm.tense
              )
            : null,
          buildErrorContrastRuleNl(
            feedback.matchedOtherForm,
            step.targetForm,
            entry,
            feedback.matchedOtherTense
          ),
        ]
          .filter(Boolean)
          .join(" ")
      : null;

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: theme.background }]}
      edges={isKeyboardVisible ? ["top"] : ["top", "bottom"]}
    >
      <View ref={containerRef} onLayout={onContainerLayout} style={styles.flex}>
        <View style={styles.topBar}>
          <SessionTopBar
            progressPct={ctrl.progressPct}
            onClose={exitGuard.requestExit}
            closeAccessibilityLabel="Sluiten"
          />
        </View>

        <Animated.View style={[styles.flex, keyboardLiftStyle]}>
          <ScrollView
            contentContainerStyle={[styles.scrollContent, centeredContentStyle]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {step?.kind === "grammar" && (
              <ParadigmGrammarStage
                entry={entry}
                plan={step.plan}
                beatIndex={ctrl.grammarBeatIndex}
                showSerto={ctrl.scriptMode !== "latin_only"}
                onSelectBeat={ctrl.handleSelectGrammarBeat}
              />
            )}

            {step?.kind === "overview" && (
              <ParadigmOverviewStage
                entry={entry}
                step={step}
                scriptMode={ctrl.scriptMode}
                theme={theme}
              />
            )}

            {step?.kind === "speak" && (
              <ParadigmSpeakStage
                step={step}
                silentMode={ctrl.silentMode}
                onCheckAnswered={ctrl.handleSpeakCheckAnswered}
                onComplete={ctrl.handleSpeakComplete}
              />
            )}

            {step?.kind === "question" && (
              <ParadigmQuestionStage
                entry={entry}
                step={step}
                feedback={ctrl.state.feedback}
                scriptMode={ctrl.scriptMode}
                isKeyboardVisible={isKeyboardVisible}
                theme={theme}
                onOpenCheatSheet={ctrl.grammarCard ? ctrl.handleOpenCheatSheet : undefined}
                onSubmitAnswer={(payload) =>
                  ctrl.handleSubmitAnswer({ type: "SUBMIT_ANSWER", ...payload })
                }
              />
            )}
          </ScrollView>

          {ctrl.state.phase === "grammar" && (
            <BottomDock>
              <View style={styles.grammarActions}>
                <SuryoyeButton
                  testID="paradigm-grammar-next-btn"
                  label={ctrl.isLastGrammarBeat ? "Bekijk de vormen" : "Volgende"}
                  variant="primary"
                  onPress={ctrl.handleNext}
                />
                {!ctrl.isLastGrammarBeat && (
                  <SuryoyeButton
                    testID="paradigm-grammar-skip-btn"
                    label="Overslaan"
                    variant="ghost"
                    size="sm"
                    onPress={ctrl.handleSkipGrammar}
                  />
                )}
              </View>
            </BottomDock>
          )}

          {ctrl.state.phase === "overview" && (
            <BottomDock>
              <SuryoyeButton
                testID="paradigm-practice-next-btn"
                label="Oefen deze vormen"
                variant="primary"
                onPress={ctrl.handleNext}
              />
            </BottomDock>
          )}

          {ctrl.state.phase === "feedback" && feedback && (
            <BottomDock>
              {wrongHintLine && (
                <Text style={[styles.dockHint, { color: theme.textSecondary }]}>
                  {wrongHintLine}
                </Text>
              )}
              <QuizFeedbackDock
                isCorrect={feedback.isCorrect}
                isRetry={step?.kind === "question" && Boolean(step.isRetry)}
                earnedXp={feedback.isCorrect ? 5 : 0}
                feedbackNote={questionFeedbackNote}
                solution={questionFeedbackSolution}
                onNext={ctrl.handleNext}
              />
            </BottomDock>
          )}
        </Animated.View>

        {ctrl.grammarCard && (
          <ParadigmGrammarSheet
            visible={ctrl.cheatSheetVisible}
            card={ctrl.grammarCard}
            theme={theme}
            onClose={ctrl.handleCloseCheatSheet}
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  flex: { flex: 1 },
  topBar: {
    ...centeredContentStyle,
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 12,
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 24,
  },
  // Keeps the main button in place when "Overslaan" disappears on the last step
  grammarActions: {
    gap: 4,
    minHeight: 96,
  },
  statsRow: {
    flexDirection: "row",
    gap: 12,
  },
  summaryCards: {
    gap: 12,
  },
  srsCardNotice: {
    gap: 4,
  },
  srsNoticeRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  srsNoticeTextCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  srsNoticeTitle: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
  },
  srsNoticeSub: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    lineHeight: 17,
  },
  contextCard: {
    gap: 6,
  },
  contextHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  contextLabel: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11,
  },
  contextSerto: {
    textAlign: "right",
  },
  contextLatin: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
    lineHeight: 18,
  },
  contextNl: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
    lineHeight: 18,
  },
  dockHint: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    lineHeight: 17,
    marginBottom: 6,
  },
});
