import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ArrowLeft, CheckCircle2, PenOff, Volume2, VolumeX, XCircle } from "lucide-react-native";
import { suraytAudio } from "../../engine/audio";
import { useSuryoyeTheme } from "../../theme/colors";
import { centeredContentStyle } from "../../theme/layout";
import { padSertoText, SURAYT_FONTS } from "../../theme/typography";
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

  if (ctrl.questions.length === 0) {
    return (
      <SafeAreaView
        style={[styles.safeArea, { backgroundColor: theme.background }]}
        edges={["top"]}
      >
        <View style={styles.emptyWrap}>
          <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
            Geen alfabetgegevens beschikbaar om te oefenen.
          </Text>
          <Pressable
            onPress={() => router.back()}
            style={[styles.primaryBtn, { backgroundColor: theme.primary }]}
          >
            <Text style={[styles.primaryBtnText, { color: theme.onPrimary }]}>Terug</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  if (ctrl.isFinished) {
    return (
      <AlphabetPracticeSummary
        correctCount={ctrl.correctCount}
        totalCount={ctrl.questions.length}
        onRestart={ctrl.handleRestart}
        onBack={() => router.back()}
      />
    );
  }

  const current = ctrl.current;
  const progressPct =
    ((ctrl.currentIndex + (ctrl.selectedId ? 1 : 0)) / ctrl.questions.length) * 100;
  const isAnswered = ctrl.selectedId !== null;
  const isCorrect = ctrl.selectedId === current?.correctOptionId;

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]} edges={["top"]}>
      <View style={styles.headerRow}>
        <Pressable onPress={() => router.back()} hitSlop={10} accessibilityLabel="Terug">
          <ArrowLeft size={22} color={theme.textPrimary} />
        </Pressable>
        <View style={[styles.progressTrack, { backgroundColor: theme.border }]}>
          <View
            style={[
              styles.progressFill,
              { backgroundColor: theme.primary, width: `${progressPct}%` },
            ]}
          />
        </View>
        <Text style={[styles.stepCounter, { color: theme.textMuted }]}>
          {ctrl.currentIndex + 1}/{ctrl.questions.length}
        </Text>
        {ctrl.writingMuted && ctrl.quizFocus !== "write" && (
          <Pressable
            onPress={ctrl.handleUnmuteWriting}
            hitSlop={8}
            accessibilityLabel="Schrijven weer aanzetten"
          >
            <PenOff size={18} color={theme.textMuted} />
          </Pressable>
        )}
        <Pressable
          onPress={ctrl.toggleSilent}
          hitSlop={10}
          accessibilityLabel={ctrl.silentMode ? "Geluid aanzetten" : "Stil oefenen"}
        >
          {ctrl.silentMode ? (
            <VolumeX size={20} color={theme.textMuted} />
          ) : (
            <Volume2 size={20} color={theme.primaryText} />
          )}
        </Pressable>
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

              <View
                style={[
                  styles.promptCard,
                  { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
                ]}
              >
                {Boolean(current.promptSerto) && (
                  <Text style={[styles.promptSerto, { color: theme.textPrimary }]}>
                    {padSertoText(current.promptSerto)}
                  </Text>
                )}

                {Boolean(current.audioUrl || current.audioAltUrl) && (
                  <View style={styles.audioControls}>
                    <Pressable
                      onPress={() =>
                        suraytAudio.playPronunciation(
                          current.id,
                          current.audioUrl,
                          1.0,
                          current.audioAltUrl
                        )
                      }
                      style={({ pressed }) => [
                        styles.audioPlayBtn,
                        { backgroundColor: theme.primary, opacity: pressed ? 0.85 : 1 },
                      ]}
                    >
                      <Volume2 size={20} color={theme.onPrimary} />
                      <Text style={[styles.audioPlayText, { color: theme.onPrimary }]}>
                        Luister
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() =>
                        suraytAudio.playPronunciation(
                          current.id,
                          current.audioUrl,
                          0.75,
                          current.audioAltUrl
                        )
                      }
                      style={({ pressed }) => [
                        styles.audioSlowBtn,
                        {
                          backgroundColor: theme.surface,
                          borderColor: theme.border,
                          opacity: pressed ? 0.8 : 1,
                        },
                      ]}
                    >
                      <Text style={[styles.audioSlowText, { color: theme.textPrimary }]}>
                        0.75x
                      </Text>
                    </Pressable>
                  </View>
                )}
              </View>

              <View style={styles.optionsGrid}>
                {current.options.map((opt) => {
                  const isSelected = ctrl.selectedId === opt.id;
                  const isOptCorrect = opt.id === current.correctOptionId;

                  let borderColor = theme.border;
                  let bgColor = theme.surfaceElevated;
                  if (isAnswered && isOptCorrect) {
                    borderColor = theme.success;
                    bgColor = theme.oliveSoft;
                  } else if (isAnswered && isSelected && !isOptCorrect) {
                    borderColor = theme.error;
                    bgColor = theme.primarySoft;
                  }

                  return (
                    <Pressable
                      key={opt.id}
                      disabled={isAnswered}
                      onPress={() => ctrl.handleSelect(opt.id)}
                      style={({ pressed }) => [
                        styles.optionCard,
                        {
                          backgroundColor: bgColor,
                          borderColor,
                          opacity: pressed && !isAnswered ? 0.8 : 1,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          opt.isSerto ? styles.optionSerto : styles.optionLatin,
                          { color: theme.textPrimary },
                        ]}
                      >
                        {opt.isSerto ? padSertoText(opt.label) : opt.label}
                      </Text>
                      {Boolean(opt.sublabel) && (
                        <Text style={[styles.optionSub, { color: theme.textSecondary }]}>
                          {opt.sublabel}
                        </Text>
                      )}
                    </Pressable>
                  );
                })}
              </View>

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
                  <Text style={[styles.feedbackText, { color: theme.textPrimary }]}>
                    {current.explanationNl.split(/([\u0700-\u074F\u200D]+)/g).map((part, idx) =>
                      /[\u0700-\u074F]/.test(part) ? (
                        <Text key={idx} style={styles.inlineSerto}>
                          {padSertoText(part)}
                        </Text>
                      ) : (
                        part
                      )
                    )}
                  </Text>
                  <Pressable
                    onPress={() => ctrl.handleNext()}
                    style={({ pressed }) => [
                      styles.nextBtn,
                      {
                        backgroundColor: isCorrect ? theme.olive : theme.primary,
                        opacity: pressed ? 0.85 : 1,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.nextBtnText,
                        { color: isCorrect ? theme.onOlive : theme.onPrimary },
                      ]}
                    >
                      {ctrl.currentIndex + 1 >= ctrl.questions.length
                        ? "Bekijk resultaat"
                        : "Volgende"}
                    </Text>
                  </Pressable>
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
  progressTrack: {
    flex: 1,
    height: 7,
    borderRadius: 4,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 4,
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
    borderRadius: 20,
    borderWidth: 1,
    paddingVertical: 22,
    paddingHorizontal: 18,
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
    alignItems: "center",
    gap: 10,
  },
  audioPlayBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 14,
  },
  audioPlayText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 14,
  },
  audioSlowBtn: {
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  audioSlowText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
  },
  optionsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  optionCard: {
    width: "48%",
    borderRadius: 16,
    borderWidth: 1.5,
    paddingVertical: 18,
    paddingHorizontal: 12,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 88,
  },
  optionSerto: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 38,
    lineHeight: 56,
    paddingHorizontal: 8,
    includeFontPadding: true,
    writingDirection: "rtl",
  },
  optionLatin: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 18,
  },
  optionSub: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    marginTop: 3,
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
  feedbackText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 14,
    lineHeight: 20,
  },
  inlineSerto: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 20,
    includeFontPadding: true,
  },
  nextBtn: {
    marginTop: 6,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: "center",
  },
  nextBtnText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 14,
  },
  primaryBtn: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 14,
    paddingVertical: 14,
    marginBottom: 10,
  },
  primaryBtnText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 15,
  },
  emptyWrap: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
    gap: 16,
  },
  emptyText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 15,
    textAlign: "center",
  },
});
