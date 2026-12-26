import React, { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { triggerSelectionHaptic } from "../../../core/utils/hapticsUtils";
import { ArrowRight, Clock, Layers, SlidersHorizontal } from "lucide-react-native";
import { ScriptSpeakingMode } from "../../../core/db/repositories";
import { useSuryoyeTheme } from "../../../theme/colors";
import { padSertoText, SURAYT_FONTS } from "../../../theme/typography";
import { ScriptIntroCard, ScriptLessonDefinition } from "../engine/scriptCurriculum";
import { ScriptLessonSettingsSheet } from "./ScriptLessonSettingsSheet";

interface ScriptLessonBriefingViewProps {
  lesson: ScriptLessonDefinition;
  introCards: readonly ScriptIntroCard[];
  silentMode?: boolean;
  autoPlayAudio: boolean;
  speakingMode: ScriptSpeakingMode;
  totalTargetCount?: number;
  hasSpeakingSupport: boolean;
  onToggleAutoPlay: () => void;
  onSelectSpeakingMode: (mode: ScriptSpeakingMode) => void;
  onStart: () => void;
}

function buildPrefsSummaryNl(
  silentMode: boolean,
  autoPlayAudio: boolean,
  speakingMode: ScriptSpeakingMode,
  hasSpeakingSupport: boolean
): string {
  if (silentMode) return "Stil oefenen staat aan";
  if (!hasSpeakingSupport) {
    return autoPlayAudio ? "Geluid speelt automatisch af" : "Geluid bij aantikken";
  }
  if (speakingMode === "silent") return "Geluid aan, zonder microfoon";
  if (speakingMode === "focus") return "Geluid aan, focus op 3 klanken";
  return autoPlayAudio ? "Geluid en meespreken staan aan" : "Meespreken aan, geluid bij tikken";
}

/**
 * Calm, single-screen pre-lesson briefing for beginners.
 * Keeps smart audio/speaking defaults out of the way behind a quiet Aanpassen sheet
 * so the letter preview and Start les CTA remain the unmistakable focus.
 */
export const ScriptLessonBriefingView: React.FC<ScriptLessonBriefingViewProps> = ({
  lesson,
  introCards,
  silentMode = false,
  autoPlayAudio,
  speakingMode,
  totalTargetCount,
  hasSpeakingSupport,
  onToggleAutoPlay,
  onSelectSpeakingMode,
  onStart,
}) => {
  const theme = useSuryoyeTheme();
  const [settingsOpen, setSettingsOpen] = useState(false);

  const targetCount = totalTargetCount ?? introCards.length;
  const estimatedMinutes =
    speakingMode === "all" && hasSpeakingSupport
      ? lesson.estimatedMinutes + 2
      : lesson.estimatedMinutes;

  const prefsSummaryNl = buildPrefsSummaryNl(
    silentMode,
    autoPlayAudio,
    speakingMode,
    hasSpeakingSupport
  );

  return (
    <View style={styles.wrapper}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        bounces={false}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.kicker, { color: theme.primaryText }]}>VOOR JE BEGINT</Text>
        <Text style={[styles.title, { color: theme.textPrimary }]}>{lesson.dashboardTitleNl}</Text>
        <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
          {lesson.learningOutcomeNl}
        </Text>

        <View style={styles.metaRow}>
          <View
            style={[styles.metaPill, { backgroundColor: theme.surface, borderColor: theme.border }]}
          >
            <Layers size={13} color={theme.primaryText} />
            <Text style={[styles.metaText, { color: theme.textSecondary }]}>
              {lesson.roundMetaNl}
            </Text>
          </View>
          <View
            style={[styles.metaPill, { backgroundColor: theme.surface, borderColor: theme.border }]}
          >
            <Clock size={13} color={theme.primaryText} />
            <Text style={[styles.metaText, { color: theme.textSecondary }]}>
              ± {estimatedMinutes} min
            </Text>
          </View>
        </View>

        <View
          style={[
            styles.previewBox,
            { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
          ]}
        >
          <Text style={[styles.previewHeading, { color: theme.textMuted }]}>
            TEKENS IN DEZE LES
          </Text>
          <View style={styles.tilesWrap}>
            {introCards.map((card) => (
              <View
                key={card.id}
                style={[
                  styles.previewTile,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                ]}
              >
                <Text style={[styles.previewGlyph, { color: theme.textPrimary }]}>
                  {padSertoText(card.sertoMain)}
                </Text>
                <Text style={[styles.previewSound, { color: theme.primaryText }]}>
                  {card.soundDisplay}
                </Text>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.prefsRow}>
          <Text style={[styles.prefsSummary, { color: theme.textMuted }]} numberOfLines={1}>
            {prefsSummaryNl}
          </Text>
          <Pressable
            onPress={() => {
              triggerSelectionHaptic();
              setSettingsOpen(true);
            }}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Lesinstellingen aanpassen"
            style={({ pressed }) => [
              styles.adjustBtn,
              {
                borderColor: theme.border,
                backgroundColor: theme.surface,
                opacity: pressed ? 0.78 : 1,
              },
            ]}
          >
            <SlidersHorizontal size={13} color={theme.textSecondary} />
            <Text style={[styles.adjustBtnText, { color: theme.textSecondary }]}>Aanpassen</Text>
          </Pressable>
        </View>
      </ScrollView>

      <View style={styles.dock}>
        <Pressable
          onPress={onStart}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.startBtn,
            { backgroundColor: theme.primary, opacity: pressed ? 0.86 : 1 },
          ]}
        >
          <Text style={[styles.startBtnText, { color: theme.onPrimary }]}>Start les</Text>
          <ArrowRight size={17} color={theme.onPrimary} />
        </Pressable>
      </View>

      <ScriptLessonSettingsSheet
        visible={settingsOpen}
        silentMode={silentMode}
        autoPlayAudio={autoPlayAudio}
        speakingMode={speakingMode}
        totalTargetCount={targetCount}
        hasSpeakingSupport={hasSpeakingSupport}
        onToggleAutoPlay={onToggleAutoPlay}
        onSelectSpeakingMode={onSelectSpeakingMode}
        onClose={() => setSettingsOpen(false)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: { flex: 1 },
  scrollContent: {
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 16,
    width: "100%",
    maxWidth: 540,
    alignSelf: "center",
  },
  kicker: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11,
    letterSpacing: 1.1,
    marginBottom: 6,
  },
  title: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 22,
    textAlign: "center",
    marginBottom: 6,
  },
  subtitle: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
    maxWidth: 320,
    marginBottom: 14,
  },
  metaRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 8,
    marginBottom: 16,
  },
  metaPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  metaText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 12 },
  previewBox: {
    width: "100%",
    borderRadius: 18,
    borderWidth: 1,
    padding: 14,
    marginBottom: 12,
  },
  previewHeading: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 10,
    letterSpacing: 0.9,
    textAlign: "center",
    marginBottom: 10,
  },
  tilesWrap: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 8 },
  previewTile: {
    minWidth: 54,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 6,
    alignItems: "center",
  },
  previewGlyph: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 26,
    lineHeight: 38,
    paddingHorizontal: 4,
    includeFontPadding: true,
    writingDirection: "rtl",
  },
  previewSound: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 12, marginTop: -2 },
  prefsRow: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    paddingHorizontal: 4,
    paddingVertical: 4,
  },
  prefsSummary: {
    flex: 1,
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
  },
  adjustBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  adjustBtnText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
  },
  dock: {
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 14,
    width: "100%",
    maxWidth: 540,
    alignSelf: "center",
  },
  startBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 20,
    width: "100%",
  },
  startBtnText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 15 },
});
