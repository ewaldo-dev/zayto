import { useCallback } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { CheckCircle2, PenOff, Volume2, VolumeX, XCircle } from "lucide-react-native";
import {
  AudioIconButton,
  EmptyStateView,
  Pill,
  PressableScale,
  SessionTopBar,
  SurfaceCard,
  SuryoyeButton,
} from "@suryoye-ui";
import { computeUniqueStepProgressPct } from "../../core/progress/goalGradientModel";
import { MixedScriptText } from "../../components/typography/MixedScriptText";
import { suraytAudio } from "../../engine/audio";
import { navigateBackOrReplace } from "../../engine/backNavigation";
import { useSessionExitGuard } from "../../hooks/useSessionExitGuard";
import { useSuryoyeTheme } from "../../theme/colors";
import { centeredContentStyle } from "../../theme/layout";
import { padSertoText, SURAYT_FONTS } from "../../theme/typography";
import { AudioPromptCard } from "../quiz/components/AudioPromptCard";
import { ScriptOptionGrid } from "../quiz/components/ScriptOptionGrid";
import { WritingExerciseStep } from "../writing/components/WritingExerciseStep";
import { AlphabetPracticeSummary } from "./components/AlphabetPracticeSummary";
import { useAlphabetPracticeController } from "./hooks/useAlphabetPracticeController";

/**
 * Interactive 10-question practice round for Surayt letters, joining forms, and Zow'e vowels.
 */
export default function AlphabetPracticeScreen() {
  const theme = useSuryoyeTheme();
  const router = useRouter();
  const { focus } = useLocalSearchParams<{ focus?: string }>();
  const ctrl = useAlphabetPracticeController(focus);
  const handleBack = useCallback(() => {
    navigateBackOrReplace(router, "/alphabet");
  }, [router]);
  const exitGuard = useSessionExitGuard({
    enabled:
      ctrl.questions.length > 0 &&
      !ctrl.isFinished &&
      (ctrl.currentIndex > 0 || ctrl.selectedId !== null),
    title: "Oefening stoppen?",
    message: "Als je nu stopt, sluit deze oefenronde af. Je beantwoorde tekens blijven bewaard.",
    onConfirmExit: handleBack,
  });

  if (ctrl.questions.length === 0) {
    return (
      <SafeAreaView
        style={[styles.safeArea, { backgroundColor: theme.background }]}
        edges={["top", "bottom"]}
      >
        <EmptyStateView
          message="Geen alfabetgegevens beschikbaar om te oefenen."
          onAction={handleBack}
        />
      </SafeAreaView>
    );
  }

  if (ctrl.isFinished) {
    return (
      <AlphabetPracticeSummary
        correctCount={ctrl.correctCount}
        totalCount={ctrl.questions.length}
        earnedXp={ctrl.sessionXp}
        onRestart={ctrl.handleRestart}
        onBack={handleBack}
      />
    );
  }

  const current = ctrl.current;
  const isAnswered = ctrl.selectedId !== null;
  const progressPct = computeUniqueStepProgressPct(
    ctrl.currentIndex + (isAnswered ? 1 : 0),
    ctrl.questions.length
  );
  const isCorrect = ctrl.selectedId === current?.correctOptionId;

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]} edges={["top"]}>
      <View style={styles.headerRow}>
        <SessionTopBar
          progressPct={progressPct}
          onClose={exitGuard.requestExit}
          closeIcon="back"
          closeAccessibilityLabel="Terug"
          rightSlot={
            <>
              <Text style={[styles.stepCounter, { color: theme.textMuted }]}>
                {ctrl.currentIndex + 1}/{ctrl.questions.length}
              </Text>
              {ctrl.writingMuted && ctrl.quizFocus !== "write" && (
                <PressableScale
                  onPress={ctrl.handleUnmuteWriting}
                  accessibilityRole="button"
                  accessibilityLabel="Schrijven weer aanzetten"
                  style={styles.headerIconBtn}
                >
                  <PenOff size={18} color={theme.textMuted} />
                </PressableScale>
              )}
              <PressableScale
                onPress={ctrl.toggleSilent}
                accessibilityRole="button"
                accessibilityLabel={ctrl.silentMode ? "Geluid aanzetten" : "Stil oefenen"}
                style={styles.headerIconBtn}
              >
                {ctrl.silentMode ? (
                  <VolumeX size={20} color={theme.textMuted} />
                ) : (
                  <Volume2 size={20} color={theme.primaryText} />
                )}
              </PressableScale>
            </>
          }
        />
      </View>

      {current && (
        <ScrollView
          contentContainerStyle={styles.body}
          showsVerticalScrollIndicator={false}
          scrollEnabled={!ctrl.isDrawing}
        >
          {current.type === "write_letter" && ctrl.activeWriteTarget ? (
            <WritingExerciseStep
              key={current.id}
              target={ctrl.activeWriteTarget}
              stage={current.writeStage ?? "copy"}
              promptTitleNl={current.promptTitleNl}
              promptSubtitleNl={current.promptSubtitleNl}
              audioItemId={current.id}
              audioUrl={current.audioUrl}
              audioAltUrl={current.audioAltUrl}
              silentMode={ctrl.silentMode}
              onComplete={ctrl.handleWriteComplete}
              onSkipWritingSession={ctrl.quizFocus === "write" ? undefined : ctrl.handleSkipWriting}
              onDrawingStateChange={ctrl.setIsDrawing}
            />
          ) : (
            <>
              <Text style={[styles.promptTitle, { color: theme.textPrimary }]}>
                {current.promptTitleNl}
              </Text>
              {Boolean(current.promptSubtitleNl) && (
                <Text style={[styles.promptSub, { color: theme.textSecondary }]}>
                  {current.promptSubtitleNl}
                </Text>
              )}

              {!current.promptSerto && (current.audioUrl || current.audioAltUrl) ? (
                <AudioPromptCard
                  onPlayNormal={() =>
                    suraytAudio.playPronunciation(
                      current.id,
                      current.audioUrl,
                      1.0,
                      current.audioAltUrl
                    )
                  }
                  onPlaySlow={() =>
                    suraytAudio.playPronunciation(
                      current.id,
                      current.audioUrl,
                      0.75,
                      current.audioAltUrl
                    )
                  }
                />
              ) : (
                <SurfaceCard tone="elevated" padding="lg" style={styles.promptCard}>
                  {Boolean(current.promptSerto) && (
                    <Text style={[styles.promptSerto, { color: theme.textPrimary }]}>
                      {padSertoText(current.promptSerto)}
                    </Text>
                  )}

                  {Boolean(current.audioUrl || current.audioAltUrl) && (
                    <View style={styles.audioControls}>
                      <Pill
                        label="0.75x"
                        size="sm"
                        tone="neutral"
                        bordered
                        accessibilityLabel="Langzaam afspelen"
                        onPress={() =>
                          suraytAudio.playPronunciation(
                            current.id,
                            current.audioUrl,
                            0.75,
                            current.audioAltUrl
                          )
                        }
                      />
                      <AudioIconButton
                        size="lg"
                        variant="solid"
                        accessibilityLabel="Beluister uitspraak"
                        onPress={() =>
                          suraytAudio.playPronunciation(
                            current.id,
                            current.audioUrl,
                            1.0,
                            current.audioAltUrl
                          )
                        }
                      />
                    </View>
                  )}
                </SurfaceCard>
              )}

              <ScriptOptionGrid
                options={current.options}
                selectedId={ctrl.selectedId}
                correctOptionId={current.correctOptionId}
                onSelect={ctrl.handleSelect}
              />

              {isAnswered && (
                <View
                  style={[
                    styles.feedbackCard,
                    {
                      backgroundColor: isCorrect ? theme.oliveSoft : theme.primarySoft,
                      borderColor: isCorrect ? theme.success : theme.error,
                    },
                  ]}
                >
                  <View style={styles.feedbackHeader}>
                    {isCorrect ? (
                      <CheckCircle2 size={18} color={theme.successText} />
                    ) : (
                      <XCircle size={18} color={theme.errorText} />
                    )}
                    <Text
                      style={[
                        styles.feedbackTitle,
                        { color: isCorrect ? theme.successText : theme.errorText },
                      ]}
                    >
                      {isCorrect ? "Goed!" : "Nog even oefenen"}
                    </Text>
                  </View>
                  <MixedScriptText
                    text={current.explanationNl}
                    fontSize={14}
                    lineHeight={20}
                    color={theme.textPrimary}
                  />
                  <SuryoyeButton
                    label={
                      ctrl.currentIndex + 1 >= ctrl.questions.length
                        ? "Bekijk resultaat"
                        : "Volgende"
                    }
                    variant={isCorrect ? "growth" : "primary"}
                    onPress={() => ctrl.handleNext()}
                    style={styles.nextBtn}
                  />
                </View>
              )}
            </>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    ...centeredContentStyle,
  },
  headerIconBtn: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  stepCounter: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
  },
  body: {
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 36,
    ...centeredContentStyle,
  },
  promptTitle: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 20,
    textAlign: "center",
  },
  promptSub: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
    textAlign: "center",
    marginTop: 4,
  },
  promptCard: {
    alignItems: "center",
    marginTop: 18,
    marginBottom: 20,
    gap: 12,
  },
  promptSerto: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 56,
    lineHeight: 82,
    paddingHorizontal: 12,
    includeFontPadding: true,
    writingDirection: "rtl",
  },
  audioControls: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  feedbackCard: {
    marginTop: 18,
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 8,
  },
  feedbackHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  feedbackTitle: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 15,
  },
  nextBtn: {
    marginTop: 6,
  },
});
