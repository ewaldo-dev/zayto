import React, { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ArrowLeft, Check, Eye, RotateCcw, Volume2 } from "lucide-react-native";
import * as Haptics from "expo-haptics";
import { alphabetRepository } from "../../core/db/repositories";
import { suraytAudio } from "../../engine/audio";
import { SertoContextualForm } from "../../engine/suraytLinguistics";
import { useSuryoyeTheme } from "../../theme/colors";
import { padSertoText, SURAYT_FONTS } from "../../theme/typography";
import { WritingCanvas } from "../writing/components/WritingCanvas";
import { buildLetterTarget } from "../writing/engine/writingTargetBuilder";
import { useWritingController, WRITING_STAGES } from "../writing/hooks/useWritingController";
import { getCardAudioTarget, getLetterSoundSummaryNl } from "./model/alphabetHubModel";

const DUAL_FORMS: readonly { key: SertoContextualForm; labelNl: string }[] = [
  { key: "isolated", labelNl: "Los" },
  { key: "initial", labelNl: "Begin" },
  { key: "medial", labelNl: "Midden" },
  { key: "final", labelNl: "Einde" },
];

const RIGHT_ONLY_FORMS: readonly { key: SertoContextualForm; labelNl: string }[] = [
  { key: "isolated", labelNl: "Los / Begin" },
  { key: "final", labelNl: "Midden / Einde" },
];

/**
 * Interactive Serto letter writing screen (Overtekenen -> Vervagend -> Vrij),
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

  const currentLetterId = letter?.id ?? null;
  if (currentLetterId !== trackedLetterId) {
    setTrackedLetterId(currentLetterId);
    setSelectedForm("isolated");
  }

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
            style={[styles.primaryBtn, { backgroundColor: theme.primary }]}
          >
            <Text style={styles.primaryBtnText}>Terug</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const scoreTone =
    ctrl.evaluation?.tier === "pass"
      ? theme.success
      : ctrl.evaluation?.tier === "close"
        ? theme.terracotta
        : theme.error;

  const isFinalStagePassed = ctrl.evaluation?.tier === "pass" && ctrl.stage === "freehand";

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
            <Volume2 size={18} color={theme.primary} />
          </Pressable>
        )}
      </View>

      <ScrollView
        contentContainerStyle={styles.body}
        bounces={false}
        showsVerticalScrollIndicator={false}
      >
        {/* Prompt card with Serto glyph + contextual form selector */}
        <View
          style={[
            styles.promptCard,
            { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
          ]}
        >
          <Text style={[styles.promptGlyph, { color: theme.primary }]}>
            {padSertoText(target.displaySerto)}
          </Text>

          <View style={styles.formRow}>
            {formOptions.map((opt) => {
              const isSelected = activeForm === opt.key;
              return (
                <Pressable
                  key={opt.key}
                  onPress={() => {
                    Haptics.selectionAsync();
                    setSelectedForm(opt.key);
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  style={[
                    styles.formPill,
                    {
                      backgroundColor: isSelected ? theme.primarySoft : theme.surface,
                      borderColor: isSelected ? theme.primary : theme.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.formPillText,
                      { color: isSelected ? theme.primary : theme.textSecondary },
                    ]}
                  >
                    {opt.labelNl}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* 3-stage progression bar */}
        <View style={styles.stageRow}>
          {WRITING_STAGES.map((item) => {
            const isActive = ctrl.stage === item.key;
            const isDone = ctrl.completedStages.has(item.key);
            return (
              <Pressable
                key={item.key}
                onPress={() => ctrl.selectStage(item.key)}
                accessibilityRole="button"
                accessibilityState={{ selected: isActive }}
                style={[
                  styles.stageChip,
                  {
                    backgroundColor: isActive ? theme.primary : theme.surfaceElevated,
                    borderColor: isActive ? theme.primary : isDone ? theme.success : theme.border,
                  },
                ]}
              >
                {isDone && !isActive && <Check size={12} color={theme.success} />}
                <Text
                  style={[
                    styles.stageChipText,
                    {
                      color: isActive ? "#FFFFFF" : isDone ? theme.success : theme.textSecondary,
                    },
                  ]}
                  numberOfLines={1}
                >
                  {item.labelNl}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Main writing canvas */}
        <WritingCanvas
          target={target}
          stage={ctrl.stage}
          userStrokes={ctrl.userStrokes}
          activeStroke={ctrl.activeStroke}
          isActiveOnGlyph={ctrl.isActiveOnGlyph}
          showComparisonOverlay={ctrl.evaluation !== null}
          hintFlashId={ctrl.hintFlashId}
          onStrokeStart={ctrl.handleStrokeStart}
          onStrokeMove={ctrl.handleStrokeMove}
          onStrokeEnd={ctrl.handleStrokeEnd}
        />

        {/* Evaluation or stage hint strip */}
        <View
          style={[
            styles.feedbackBox,
            {
              backgroundColor: theme.surfaceElevated,
              borderColor: ctrl.evaluation ? scoreTone : theme.border,
            },
          ]}
        >
          {ctrl.evaluation ? (
            <View style={styles.feedbackContent}>
              <View style={[styles.scoreBadge, { backgroundColor: scoreTone }]}>
                <Text style={styles.scoreBadgeText}>{ctrl.evaluation.totalScore}%</Text>
              </View>
              <Text style={[styles.feedbackText, { color: theme.textPrimary }]}>
                {ctrl.evaluation.feedbackNl}
              </Text>
            </View>
          ) : (
            <Text style={[styles.hintText, { color: theme.textSecondary }]}>
              {ctrl.stage === "guided"
                ? "Teken de letter netjes over van rechts naar links."
                : ctrl.stage === "faded"
                  ? "De gids vervaagt zodra je begint te schrijven."
                  : "Schrijf de letter vrij op de basislijn (rechts naar links)."}
            </Text>
          )}
        </View>
      </ScrollView>

      {/* Bottom thumb-zone action bar */}
      <View style={[styles.bottomBar, { borderTopColor: theme.border }]}>
        <Pressable
          onPress={ctrl.resetCanvas}
          disabled={!ctrl.hasInk}
          accessibilityRole="button"
          accessibilityLabel="Wissen"
          style={[
            styles.secondaryBtn,
            {
              backgroundColor: theme.surfaceElevated,
              borderColor: theme.border,
              opacity: ctrl.hasInk ? 1 : 0.45,
            },
          ]}
        >
          <RotateCcw size={18} color={theme.textPrimary} />
          <Text style={[styles.secondaryBtnText, { color: theme.textPrimary }]}>Wis</Text>
        </Pressable>

        <Pressable
          onPress={ctrl.flashHint}
          accessibilityRole="button"
          accessibilityLabel="Toon voorbeeld op het schrijfveld"
          style={[
            styles.secondaryBtn,
            { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
          ]}
        >
          <Eye size={18} color={theme.textPrimary} />
          <Text style={[styles.secondaryBtnText, { color: theme.textPrimary }]}>Voorbeeld</Text>
        </Pressable>

        <Pressable
          onPress={
            ctrl.canAdvance
              ? ctrl.advanceStage
              : isFinalStagePassed
                ? () => router.back()
                : ctrl.checkDrawing
          }
          disabled={!ctrl.hasInk && !ctrl.canAdvance && !isFinalStagePassed}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.primaryBtn,
            {
              backgroundColor:
                ctrl.hasInk || ctrl.canAdvance || isFinalStagePassed
                  ? ctrl.canAdvance || isFinalStagePassed
                    ? theme.success
                    : theme.primary
                  : theme.archStroke,
              opacity: pressed ? 0.88 : 1,
            },
          ]}
        >
          <Text style={styles.primaryBtnText}>
            {ctrl.canAdvance ? "Volgende stap" : isFinalStagePassed ? "Klaar" : "Controleer"}
          </Text>
        </Pressable>
      </View>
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
    paddingBottom: 20,
    gap: 12,
  },
  promptCard: {
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  promptGlyph: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 40,
    lineHeight: 58,
    paddingHorizontal: 8,
    includeFontPadding: true,
  },
  formRow: {
    flex: 1,
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "flex-end",
    gap: 6,
  },
  formPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  formPillText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
  },
  stageRow: {
    flexDirection: "row",
    gap: 8,
  },
  stageChip: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: 12,
    borderWidth: 1,
  },
  stageChipText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
  },
  feedbackBox: {
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 11,
    minHeight: 48,
    justifyContent: "center",
  },
  feedbackContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  scoreBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  scoreBadgeText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
    color: "#FFFFFF",
  },
  feedbackText: {
    flex: 1,
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
  },
  hintText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
  },
  bottomBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
  },
  secondaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 13,
    borderRadius: 14,
    borderWidth: 1,
  },
  secondaryBtnText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
  },
  primaryBtn: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
    borderRadius: 14,
  },
  primaryBtnText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 15,
    color: "#FFFFFF",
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
});
