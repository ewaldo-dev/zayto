import React, { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ArrowLeft, EyeOff, Volume2 } from "lucide-react-native";
import * as Haptics from "expo-haptics";
import { alphabetRepository } from "../../core/db/repositories";
import { suraytAudio } from "../../engine/audio";
import { resolveScriptItemKind } from "../../engine/scriptItemKind";
import { SertoContextualForm } from "../../engine/suraytLinguistics";
import { recordExerciseAttempt } from "../../engine/tracker";
import { useSuryoyeTheme } from "../../theme/colors";
import { padSertoText, SURAYT_FONTS } from "../../theme/typography";
import { WritingActionBar } from "../writing/components/WritingActionBar";
import { WritingCanvas } from "../writing/components/WritingCanvas";
import { WritingFeedbackStrip } from "../writing/components/WritingFeedbackStrip";
import { WritingStageStepper } from "../writing/components/WritingStageStepper";
import {
  buildLetterTarget,
  formatContextualLetterDisplay,
} from "../writing/engine/writingTargetBuilder";
import { useWritingController } from "../writing/hooks/useWritingController";
import {
  clearActiveStudyContext,
  setActiveStudyContext,
} from "../feedback/model/breadcrumbTracker";
import { getCardAudioTarget, getLetterSoundSummaryNl } from "./model/alphabetHubModel";

const DUAL_FORMS: readonly { key: SertoContextualForm; labelNl: string }[] = [
  { key: "isolated", labelNl: "Los" },
  { key: "initial", labelNl: "Begin" },
  { key: "medial", labelNl: "Midden" },
  { key: "final", labelNl: "Einde" },
];

const RIGHT_ONLY_FORMS: readonly { key: SertoContextualForm; labelNl: string }[] = [
  { key: "isolated", labelNl: "Los / begin" },
  { key: "final", labelNl: "Midden / einde" },
];

/**
 * Interactive Serto letter writing screen (Overtekenen -> Naschrijven -> Vrij),
 * launched from LetterDetailModal and powered by the shared writing engine.
 */
export default function LetterWritingScreen() {
  const theme = useSuryoyeTheme();
  const router = useRouter();
  const { letterId } = useLocalSearchParams<{ letterId?: string }>();

  const letter = useMemo(() => {
    const all = alphabetRepository.getAllLetters("syriac");
    return all.find((item) => item.id === letterId) ?? all[0] ?? null;
  }, [letterId]);

  const formOptions = letter?.joiningType === "right_only" ? RIGHT_ONLY_FORMS : DUAL_FORMS;
  const [trackedLetterId, setTrackedLetterId] = useState<string | null>(letter?.id ?? null);
  const [selectedForm, setSelectedForm] = useState<SertoContextualForm>("isolated");
  const [isDrawing, setIsDrawing] = useState(false);
  const [earnedXp, setEarnedXp] = useState(0);
  const recordedKeysRef = useRef<Set<string>>(new Set());
  const attemptStartRef = useRef<number>(0);

  const currentLetterId = letter?.id ?? null;
  if (currentLetterId !== trackedLetterId) {
    setTrackedLetterId(currentLetterId);
    setSelectedForm("isolated");
    setIsDrawing(false);
    setEarnedXp(0);
  }

  useEffect(() => {
    attemptStartRef.current = 0;
  }, [trackedLetterId]);

  useEffect(() => {
    if (!trackedLetterId) {
      clearActiveStudyContext();
      return;
    }
    setActiveStudyContext({
      letterId: trackedLetterId,
      stepType: "letter_write",
    });
    return () => {
      clearActiveStudyContext();
    };
  }, [trackedLetterId]);

  const activeForm: SertoContextualForm = formOptions.some((o) => o.key === selectedForm)
    ? selectedForm
    : "isolated";

  const target = useMemo(() => {
    if (!letter) return null;
    return buildLetterTarget(letter.sertoIsolated, { form: activeForm });
  }, [activeForm, letter]);

  const ctrl = useWritingController(target);
  const audioTarget = letter ? getCardAudioTarget(letter) : null;
  const soundSummary = letter ? getLetterSoundSummaryNl(letter) : "";

  if (!letter || !target) {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]}>
        <View style={styles.emptyWrap}>
          <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
            Letter kon niet worden geladen.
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

  const isFinalStagePassed = ctrl.evaluation?.tier === "pass" && ctrl.stage === "freehand";
  const hideFormPreview = ctrl.stage === "freehand" && ctrl.evaluation === null;
  const stageHintNl =
    ctrl.stage === "guided"
      ? "Teken de letter netjes over van rechts naar links."
      : ctrl.stage === "copy"
        ? "Schrijf de letter na op het lege veld."
        : "Schrijf de letter uit je hoofd op de basislijn (rechts naar links).";

  const primaryLabel = ctrl.canAdvance
    ? "Volgende stap"
    : isFinalStagePassed
      ? "Klaar"
      : "Controleer";

  const handlePrimaryPress = () => {
    if (ctrl.canAdvance) {
      setEarnedXp(0);
      attemptStartRef.current = 0;
      ctrl.advanceStage();
    } else if (isFinalStagePassed) {
      router.back();
    } else {
      const result = ctrl.checkDrawing();
      if (result?.tier === "pass" && ctrl.stage === "freehand") {
        const recordKey = `${letter.id}:${activeForm}`;
        if (!recordedKeysRef.current.has(recordKey)) {
          recordedKeysRef.current.add(recordKey);
          const responseTimeMs =
            attemptStartRef.current > 0
              ? Math.max(400, Date.now() - attemptStartRef.current)
              : 1500;
          recordExerciseAttempt({
            itemId: letter.id,
            itemType: "letter",
            scriptItemKind: resolveScriptItemKind(letter.id, "letter", [letter], []),
            skillPillar: "serto_reading",
            isCorrect: true,
            responseTimeMs,
            explicitRating: 3,
          })
            .then((res) => setEarnedXp(res.xpEarned))
            .catch(() => {});
        }
      }
    }
  };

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
            Schrijf: {letter.nameLat}
          </Text>
          <Text style={[styles.headerSub, { color: theme.textMuted }]} numberOfLines={1}>
            {soundSummary}
          </Text>
        </View>

        {audioTarget && (
          <Pressable
            onPress={() => {
              Haptics.selectionAsync();
              suraytAudio.togglePronunciation(
                audioTarget.itemKey,
                audioTarget.audioUrl,
                1.0,
                audioTarget.audioAltUrl
              );
            }}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={audioTarget.accessibilityLabelNl}
            style={[
              styles.audioBtn,
              { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
            ]}
          >
            <Volume2 size={18} color={theme.primaryText} />
          </Pressable>
        )}
      </View>

      <ScrollView
        scrollEnabled={!isDrawing}
        contentContainerStyle={styles.body}
        bounces={false}
        showsVerticalScrollIndicator={false}
      >
        {/* Single-row contextual form selector with live Serto previews */}
        <View style={styles.formStrip} accessibilityRole="radiogroup">
          {formOptions.map((opt) => {
            const isSelected = activeForm === opt.key;
            const previewGlyph = formatContextualLetterDisplay(letter.sertoIsolated, opt.key);
            return (
              <Pressable
                key={opt.key}
                onPress={() => {
                  Haptics.selectionAsync();
                  setEarnedXp(0);
                  attemptStartRef.current = Date.now();
                  setSelectedForm(opt.key);
                }}
                accessibilityRole="radio"
                accessibilityState={{ selected: isSelected }}
                accessibilityLabel={`Vorm: ${opt.labelNl}`}
                style={({ pressed }) => [
                  styles.formTile,
                  {
                    backgroundColor: isSelected ? theme.surfaceElevated : theme.surface,
                    borderColor: isSelected ? theme.primary : theme.border,
                    borderWidth: isSelected ? 1.5 : 1,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}
              >
                {hideFormPreview ? (
                  <View style={styles.formTileHiddenGlyph}>
                    <EyeOff size={18} color={isSelected ? theme.primaryText : theme.textMuted} />
                  </View>
                ) : (
                  <Text
                    style={[
                      styles.formTileGlyph,
                      { color: isSelected ? theme.primaryText : theme.textPrimary },
                    ]}
                    numberOfLines={1}
                  >
                    {padSertoText(previewGlyph)}
                  </Text>
                )}
                <Text
                  style={[
                    styles.formTileLabel,
                    {
                      color: isSelected ? theme.primaryText : theme.textSecondary,
                      fontFamily: isSelected ? SURAYT_FONTS.latinBold : SURAYT_FONTS.latinRegular,
                    },
                  ]}
                  numberOfLines={1}
                >
                  {opt.labelNl}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Connected 3-stage progression bar */}
        <WritingStageStepper
          activeStage={ctrl.stage}
          completedStages={ctrl.completedStages}
          onSelectStage={(nextStage) => {
            setEarnedXp(0);
            attemptStartRef.current = Date.now();
            ctrl.selectStage(nextStage);
          }}
        />

        {/* Main writing canvas */}
        <WritingCanvas
          target={target}
          stage={ctrl.stage}
          userStrokes={ctrl.userStrokes}
          activeStroke={ctrl.activeStroke}
          isActiveOnGlyph={ctrl.isActiveOnGlyph}
          showComparisonOverlay={ctrl.evaluation !== null}
          missedDiacritics={ctrl.evaluation?.missedDiacritics}
          onStrokeStart={(pt) => {
            if (attemptStartRef.current === 0) attemptStartRef.current = Date.now();
            ctrl.handleStrokeStart(pt);
          }}
          onStrokeMove={ctrl.handleStrokeMove}
          onStrokeEnd={ctrl.handleStrokeEnd}
          onDrawingStateChange={setIsDrawing}
        />

        {/* Borderless idle hint or highlighted evaluation banner */}
        <WritingFeedbackStrip
          evaluation={ctrl.evaluation}
          hintTextNl={stageHintNl}
          earnedXp={earnedXp}
        />
      </ScrollView>

      {/* Shared bottom thumb-zone action bar */}
      <WritingActionBar
        hasInk={ctrl.hasInk}
        primaryLabel={primaryLabel}
        primaryDisabled={!ctrl.hasInk && !ctrl.canAdvance && !isFinalStagePassed}
        primaryTone={ctrl.canAdvance || isFinalStagePassed ? "success" : "primary"}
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
    paddingHorizontal: 16,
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
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 16,
    gap: 12,
    width: "100%",
    maxWidth: 660,
    alignSelf: "center",
  },
  formStrip: {
    flexDirection: "row",
    gap: 8,
  },
  formTile: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 7,
    paddingHorizontal: 4,
    borderRadius: 14,
  },
  formTileGlyph: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 28,
    lineHeight: 44,
    paddingHorizontal: 4,
    includeFontPadding: true,
    textAlign: "center",
  },
  formTileHiddenGlyph: {
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  formTileLabel: {
    fontSize: 11,
    textAlign: "center",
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
