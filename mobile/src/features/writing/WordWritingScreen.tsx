import React, { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ArrowLeft, Volume2 } from "lucide-react-native";
import * as Haptics from "expo-haptics";
import { wordRepository } from "../../core/db/repositories";
import { suraytAudio } from "../../engine/audio";
import { cleanLatinDisplay } from "../../engine/suraytLinguistics";
import { useSuryoyeTheme } from "../../theme/colors";
import { padSertoText, SURAYT_FONTS } from "../../theme/typography";
import { WritingActionBar } from "./components/WritingActionBar";
import { WritingCanvas } from "./components/WritingCanvas";
import { WritingFeedbackStrip } from "./components/WritingFeedbackStrip";
import { WritingStageStepper } from "./components/WritingStageStepper";
import {
  buildWordTarget,
  extractWritableWordParts,
  stripSertoVowelMarks,
} from "./engine/writingTargetBuilder";
import { useWritingController } from "./hooks/useWritingController";

/**
 * Interactive Serto word writing screen (Overtekenen -> Vervagend -> Vrij),
 * powered by the same shared writing engine as LetterWritingScreen.
 * Automatically handles any word in surayt.db and splits multi-word phrases into steps.
 */
export default function WordWritingScreen() {
  const theme = useSuryoyeTheme();
  const router = useRouter();
  const { wordId } = useLocalSearchParams<{ wordId?: string }>();

  const word = useMemo(() => {
    if (!wordId) return null;
    return wordRepository.getByIds([wordId])[0] ?? null;
  }, [wordId]);

  const wordParts = useMemo(
    () => (word?.suraytSerto ? extractWritableWordParts(word.suraytSerto) : []),
    [word]
  );

  const [trackedWordId, setTrackedWordId] = useState<string | null>(word?.id ?? null);
  const [partIndex, setPartIndex] = useState(0);
  const [includeVowels, setIncludeVowels] = useState(false);

  const currentWordId = word?.id ?? null;
  if (currentWordId !== trackedWordId) {
    setTrackedWordId(currentWordId);
    setPartIndex(0);
    setIncludeVowels(false);
  }

  const safePartIndex = Math.min(partIndex, Math.max(0, wordParts.length - 1));
  const activePart = wordParts[safePartIndex] ?? "";

  const target = useMemo(() => {
    if (!activePart) return null;
    return buildWordTarget(activePart, { includeVowels });
  }, [activePart, includeVowels]);

  const [isDrawing, setIsDrawing] = useState(false);
  const ctrl = useWritingController(target);

  if (!word || !target) {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]}>
        <View style={styles.emptyWrap}>
          <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
            Woord kon niet worden geladen.
          </Text>
          <Pressable
            onPress={() => router.back()}
            style={[styles.fallbackBtn, { backgroundColor: theme.primary }]}
          >
            <Text style={styles.fallbackBtnText}>Terug</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const latinDisplay = cleanLatinDisplay(word.suraytLat);
  const hasAudio = Boolean(word.audioUrl || word.audioAltUrl);
  const hasNextPart = safePartIndex < wordParts.length - 1;
  const isPartCompleted = ctrl.evaluation?.tier === "pass" && ctrl.stage === "freehand";

  const stageHintNl =
    ctrl.stage === "guided"
      ? "Teken het woord netjes over van rechts naar links."
      : ctrl.stage === "faded"
        ? "De gids vervaagt zodra je begint te schrijven."
        : "Schrijf het woord vrij op de basislijn (rechts naar links).";

  const handlePrimaryPress = () => {
    if (ctrl.canAdvance) {
      ctrl.advanceStage();
      return;
    }
    if (isPartCompleted) {
      if (hasNextPart) {
        Haptics.selectionAsync();
        setPartIndex((prev) => prev + 1);
      } else {
        router.back();
      }
      return;
    }
    ctrl.checkDrawing();
  };

  const primaryLabel = ctrl.canAdvance
    ? "Volgende stap"
    : isPartCompleted
      ? hasNextPart
        ? "Volgende woord"
        : "Klaar"
      : "Controleer";

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: theme.background }]}
      edges={["top", "bottom"]}
    >
      {/* Top navigation bar */}
      <View style={[styles.topBar, { borderBottomColor: theme.border }]}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={10}
          style={styles.iconBtn}
          accessibilityRole="button"
          accessibilityLabel="Terug"
        >
          <ArrowLeft size={22} color={theme.textPrimary} />
        </Pressable>

        <View style={styles.headerMeta}>
          <Text style={[styles.headerTitle, { color: theme.textPrimary }]} numberOfLines={1}>
            Schrijf: {latinDisplay}
          </Text>
          <Text style={[styles.headerSub, { color: theme.textMuted }]} numberOfLines={1}>
            {word.translationNl}
          </Text>
        </View>

        {hasAudio && (
          <Pressable
            onPress={() => {
              Haptics.selectionAsync();
              suraytAudio.togglePronunciation(word.id, word.audioUrl, 1.0, word.audioAltUrl);
            }}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Beluister uitspraak"
            style={[
              styles.audioBtn,
              { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
            ]}
          >
            <Volume2 size={18} color={theme.primary} />
          </Pressable>
        )}
      </View>

      <ScrollView
        scrollEnabled={!isDrawing}
        contentContainerStyle={styles.body}
        bounces={false}
        showsVerticalScrollIndicator={false}
      >
        {/* Prompt card with active Serto word + optional Zow'e toggle */}
        <View
          style={[
            styles.promptCard,
            { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
          ]}
        >
          <Text style={[styles.promptWord, { color: theme.primary }]}>
            {padSertoText(includeVowels ? activePart : stripSertoVowelMarks(activePart))}
          </Text>

          <View style={styles.controlsRow}>
            {wordParts.length > 1 && (
              <View style={styles.partRow}>
                {wordParts.map((part, idx) => {
                  const isActive = idx === safePartIndex;
                  return (
                    <Pressable
                      key={`${part}_${idx}`}
                      onPress={() => {
                        Haptics.selectionAsync();
                        setPartIndex(idx);
                      }}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isActive }}
                      style={[
                        styles.pillBtn,
                        {
                          backgroundColor: isActive ? theme.primarySoft : theme.surface,
                          borderColor: isActive ? theme.primary : theme.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.pillText,
                          { color: isActive ? theme.primary : theme.textSecondary },
                        ]}
                      >
                        Woord {idx + 1}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            )}

            <Pressable
              onPress={() => {
                Haptics.selectionAsync();
                setIncludeVowels((prev) => !prev);
              }}
              accessibilityRole="switch"
              accessibilityState={{ checked: includeVowels }}
              style={[
                styles.pillBtn,
                {
                  backgroundColor: includeVowels ? theme.primarySoft : theme.surface,
                  borderColor: includeVowels ? theme.primary : theme.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.pillText,
                  { color: includeVowels ? theme.primary : theme.textSecondary },
                ]}
              >
                {includeVowels ? "Met klinkers" : "Zonder klinkers"}
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Connected 3-stage progression bar */}
        <WritingStageStepper
          activeStage={ctrl.stage}
          completedStages={ctrl.completedStages}
          onSelectStage={ctrl.selectStage}
        />

        {/* Shared interactive writing canvas */}
        <WritingCanvas
          target={target}
          stage={ctrl.stage}
          userStrokes={ctrl.userStrokes}
          activeStroke={ctrl.activeStroke}
          isActiveOnGlyph={ctrl.isActiveOnGlyph}
          showComparisonOverlay={ctrl.evaluation !== null}
          onStrokeStart={ctrl.handleStrokeStart}
          onStrokeMove={ctrl.handleStrokeMove}
          onStrokeEnd={ctrl.handleStrokeEnd}
          onDrawingStateChange={setIsDrawing}
        />

        {/* Borderless idle hint or highlighted evaluation banner */}
        <WritingFeedbackStrip evaluation={ctrl.evaluation} hintTextNl={stageHintNl} />
      </ScrollView>

      {/* Shared bottom thumb-zone action bar */}
      <WritingActionBar
        hasInk={ctrl.hasInk}
        primaryLabel={primaryLabel}
        primaryDisabled={!ctrl.hasInk && !ctrl.canAdvance && !isPartCompleted}
        primaryTone={ctrl.canAdvance || isPartCompleted ? "success" : "primary"}
        onReset={ctrl.resetCanvas}
        onPrimaryPress={handlePrimaryPress}
      />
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
    borderBottomWidth: 1,
    gap: 10,
  },
  iconBtn: { padding: 4 },
  headerMeta: { flex: 1 },
  headerTitle: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 17 },
  headerSub: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 12 },
  audioBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  body: {
    paddingHorizontal: 12,
    paddingTop: 12,
    paddingBottom: 16,
    gap: 12,
    width: "100%",
    maxWidth: 660,
    alignSelf: "center",
  },
  promptCard: {
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    alignItems: "center",
    gap: 8,
  },
  promptWord: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 34,
    lineHeight: 52,
    paddingHorizontal: 8,
    includeFontPadding: true,
    writingDirection: "rtl",
    textAlign: "center",
  },
  controlsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  partRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  pillBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  pillText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
  },
  emptyWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 16,
  },
  emptyText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 15,
  },
  fallbackBtn: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 14,
  },
  fallbackBtnText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 15,
    color: "#FFFFFF",
  },
});
