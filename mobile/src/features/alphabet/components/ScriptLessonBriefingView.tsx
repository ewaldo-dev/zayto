import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { ArrowRight, Clock, Layers, Mic, MicOff, Volume2, VolumeX } from "lucide-react-native";
import { ScriptSpeakingMode } from "../../../core/db/repositories";
import { useSuryoyeTheme } from "../../../theme/colors";
import { padSertoText, SURAYT_FONTS } from "../../../theme/typography";
import { ScriptIntroCard, ScriptLessonDefinition } from "../engine/scriptCurriculum";

interface ScriptLessonBriefingViewProps {
  lesson: ScriptLessonDefinition;
  introCards: readonly ScriptIntroCard[];
  autoPlayAudio: boolean;
  speakingMode: ScriptSpeakingMode;
  speakStepCount: number;
  totalTargetCount?: number;
  hasSpeakingSupport: boolean;
  onToggleAutoPlay: () => void;
  onSelectSpeakingMode: (mode: ScriptSpeakingMode) => void;
  onStart: () => void;
}

/**
 * Calm pre-lesson briefing giving learners clear scope, letter preview, audio control,
 * and a warm speaking-first intensity selector with a quiet escape link underneath.
 */
export const ScriptLessonBriefingView: React.FC<ScriptLessonBriefingViewProps> = ({
  lesson,
  introCards,
  autoPlayAudio,
  speakingMode,
  speakStepCount,
  totalTargetCount,
  hasSpeakingSupport,
  onToggleAutoPlay,
  onSelectSpeakingMode,
  onStart,
}) => {
  const theme = useSuryoyeTheme();
  const targetCount = totalTargetCount ?? introCards.length;
  const estimatedMinutes =
    speakingMode === "all" && hasSpeakingSupport
      ? lesson.estimatedMinutes + 2
      : lesson.estimatedMinutes;

  return (
    <View style={styles.wrapper}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <Text style={[styles.kicker, { color: theme.primary }]}>VOOR JE BEGINT</Text>
        <Text style={[styles.title, { color: theme.textPrimary }]}>{lesson.dashboardTitleNl}</Text>
        <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
          {lesson.learningOutcomeNl}
        </Text>

        <View style={styles.metaRow}>
          <View
            style={[styles.metaPill, { backgroundColor: theme.surface, borderColor: theme.border }]}
          >
            <Layers size={13} color={theme.primary} />
            <Text style={[styles.metaText, { color: theme.textSecondary }]}>
              {lesson.roundMetaNl}
            </Text>
          </View>
          <View
            style={[styles.metaPill, { backgroundColor: theme.surface, borderColor: theme.border }]}
          >
            <Clock size={13} color={theme.primary} />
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
                <Text style={[styles.previewSound, { color: theme.primary }]}>
                  {card.soundDisplay}
                </Text>
              </View>
            ))}
          </View>
        </View>

        <Pressable
          onPress={onToggleAutoPlay}
          accessibilityRole="switch"
          accessibilityState={{ checked: autoPlayAudio }}
          style={[
            styles.audioPrefRow,
            { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
          ]}
        >
          <View style={[styles.audioIconWrap, { backgroundColor: theme.primarySoft }]}>
            {autoPlayAudio ? (
              <Volume2 size={16} color={theme.primary} />
            ) : (
              <VolumeX size={16} color={theme.textSecondary} />
            )}
          </View>
          <View style={styles.audioTextWrap}>
            <Text style={[styles.audioTitle, { color: theme.textPrimary }]}>
              {autoPlayAudio ? "Geluid speelt automatisch af" : "Geluid alleen wanneer je tikt"}
            </Text>
            <Text style={[styles.audioSub, { color: theme.textSecondary }]}>
              Tik om te wisselen. Je kunt elke letter altijd aantikken om te luisteren.
            </Text>
          </View>
        </Pressable>

        {hasSpeakingSupport && (
          <View
            style={[
              styles.speakModeCard,
              { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
            ]}
          >
            <View style={styles.speakModeHeader}>
              {speakingMode === "silent" ? (
                <MicOff size={16} color={theme.textSecondary} />
              ) : (
                <Mic size={16} color={theme.primary} />
              )}
              <Text style={[styles.audioTitle, { color: theme.textPrimary }]}>
                {speakingMode === "silent"
                  ? "Stil oefenen staat aan (zonder microfoon)"
                  : `Hardop meespreken (${speakStepCount} tekens)`}
              </Text>
            </View>

            <Text style={[styles.speakEncouragement, { color: theme.textSecondary }]}>
              Hardop nazeggen helpt je letters sneller te onthouden. 100% prive op je telefoon.
            </Text>

            <View style={styles.modeSegmentRow}>
              <Pressable
                onPress={() => onSelectSpeakingMode("all")}
                accessibilityRole="button"
                accessibilityState={{ selected: speakingMode === "all" }}
                style={[
                  styles.modeBtn,
                  {
                    backgroundColor: speakingMode === "all" ? theme.primary : theme.surface,
                    borderColor: speakingMode === "all" ? theme.primary : theme.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.modeBtnTitle,
                    { color: speakingMode === "all" ? "#FFFFFF" : theme.textPrimary },
                  ]}
                  numberOfLines={1}
                >
                  Alle tekens
                </Text>
                <Text
                  style={[
                    styles.modeBtnDesc,
                    { color: speakingMode === "all" ? "#FFFFFF" : theme.textMuted },
                  ]}
                  numberOfLines={1}
                >
                  Aanbevolen ({targetCount} tekens)
                </Text>
              </Pressable>

              <Pressable
                onPress={() => onSelectSpeakingMode("focus")}
                accessibilityRole="button"
                accessibilityState={{ selected: speakingMode === "focus" }}
                style={[
                  styles.modeBtn,
                  {
                    backgroundColor: speakingMode === "focus" ? theme.primary : theme.surface,
                    borderColor: speakingMode === "focus" ? theme.primary : theme.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.modeBtnTitle,
                    { color: speakingMode === "focus" ? "#FFFFFF" : theme.textPrimary },
                  ]}
                  numberOfLines={1}
                >
                  Focus
                </Text>
                <Text
                  style={[
                    styles.modeBtnDesc,
                    { color: speakingMode === "focus" ? "#FFFFFF" : theme.textMuted },
                  ]}
                  numberOfLines={1}
                >
                  3 kernklanken
                </Text>
              </Pressable>
            </View>

            {speakingMode !== "silent" ? (
              <Pressable
                onPress={() => onSelectSpeakingMode("silent")}
                hitSlop={8}
                accessibilityRole="button"
                style={styles.silentLinkBtn}
              >
                <MicOff size={13} color={theme.textMuted} />
                <Text style={[styles.silentLinkText, { color: theme.textMuted }]}>
                  Nu even stil oefenen (zonder microfoon)
                </Text>
              </Pressable>
            ) : (
              <Text style={[styles.silentActiveHint, { color: theme.textMuted }]}>
                Kies hierboven Alle tekens of Focus om weer mee te spreken.
              </Text>
            )}
          </View>
        )}
      </ScrollView>

      <View style={styles.dock}>
        <Pressable
          onPress={onStart}
          style={({ pressed }) => [
            styles.startBtn,
            { backgroundColor: theme.primary, opacity: pressed ? 0.86 : 1 },
          ]}
        >
          <Text style={styles.startBtnText}>Ik ben klaar, start les</Text>
          <ArrowRight size={17} color="#FFFFFF" />
        </Pressable>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: { flex: 1 },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 16,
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
    marginBottom: 14,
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
  audioPrefRow: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
  },
  audioIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  audioTextWrap: { flex: 1 },
  audioTitle: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 13 },
  audioSub: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 12, lineHeight: 16, marginTop: 2 },
  speakModeCard: {
    width: "100%",
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    marginTop: 10,
    gap: 8,
  },
  speakModeHeader: { flexDirection: "row", alignItems: "center", gap: 8 },
  speakEncouragement: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    lineHeight: 17,
  },
  modeSegmentRow: { flexDirection: "row", gap: 8 },
  modeBtn: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 8,
    alignItems: "center",
  },
  modeBtnTitle: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 13 },
  modeBtnDesc: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 11, marginTop: 2 },
  silentLinkBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 4,
  },
  silentLinkText: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 12 },
  silentActiveHint: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 11,
    textAlign: "center",
  },
  dock: { paddingHorizontal: 18, paddingTop: 10, paddingBottom: 14 },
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
  startBtnText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 15, color: "#FFFFFF" },
});
