import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Info,
  Languages,
  RotateCcw,
} from "lucide-react-native";
import * as Haptics from "expo-haptics";
import type {
  ExerciseQuestionStatus,
  ExerciseRowItem,
  ReadingScriptMode,
} from "../../../core/db/repositories";
import { useSuryoyeTheme } from "../../../theme/colors";
import { padSertoText, SURAYT_FONTS } from "../../../theme/typography";
import { extractRowScripts } from "../model/readingExerciseModel";

interface OpenQuestionCardProps {
  qKey: string;
  row: ExerciseRowItem;
  status?: ExerciseQuestionStatus;
  scriptMode: ReadingScriptMode;
  showAllNl: boolean;
  onSetStatus: (qKey: string, nextStatus: ExerciseQuestionStatus) => void;
  onOpenStoryParagraph: (paraIndex: number) => void;
}

/**
 * Calm, progressive-disclosure card for Section A (Begrip) and Section C (Verdieping).
 * Evaluation buttons appear contextually once expanded or when the answer is revealed,
 * keeping vertical chrome minimal across multi-question lists.
 */
export const OpenQuestionCard: React.FC<OpenQuestionCardProps> = ({
  qKey,
  row,
  status,
  scriptMode,
  showAllNl,
  onSetStatus,
  onOpenStoryParagraph,
}) => {
  const theme = useSuryoyeTheme();
  const [expanded, setExpanded] = useState(false);
  const [revealNl, setRevealNl] = useState(false);
  const [revealAnswer, setRevealAnswer] = useState(false);
  const [revealBg, setRevealBg] = useState(false);

  const { latin, serto } = extractRowScripts(row.cells);
  const showLatin = (scriptMode === "both" || scriptMode === "latin") && Boolean(latin);
  const showSerto = (scriptMode === "both" || scriptMode === "serto") && Boolean(serto);
  const nlVisible = showAllNl || revealNl;
  const showEval = expanded || revealAnswer || Boolean(status);

  const hasHint = typeof row.hintParagraphIndex === "number";

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme.surfaceElevated,
          borderColor:
            status === "understood"
              ? theme.olive
              : status === "practice"
                ? theme.primary
                : theme.border,
        },
      ]}
    >
      <Pressable
        onPress={() => {
          Haptics.selectionAsync();
          setExpanded((prev) => !prev);
        }}
        style={styles.bodyPressable}
      >
        <View style={styles.bodyMain}>
          {showLatin && (
            <Text style={[styles.qLatin, { color: theme.textPrimary }]}>{latin}</Text>
          )}
          {showSerto && (
            <Text style={[styles.qSerto, { color: theme.textPrimary }]}>
              {padSertoText(serto)}
            </Text>
          )}
          {Boolean(row.questionNl) && nlVisible && (
            <Text style={[styles.qNl, { color: theme.textSecondary }]}>{row.questionNl}</Text>
          )}
        </View>
        <View style={styles.statusCol}>
          {status === "understood" && <CheckCircle2 size={16} color={theme.olive} />}
          {status === "practice" && <RotateCcw size={15} color={theme.primary} />}
          {expanded ? (
            <ChevronUp size={16} color={theme.textMuted} />
          ) : (
            <ChevronDown size={16} color={theme.textMuted} />
          )}
        </View>
      </Pressable>

      {row.subPrompts && row.subPrompts.length > 0 && (
        <View style={[styles.subPromptList, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          {row.subPrompts.map((sp, idx) => (
            <View key={`${qKey}_sp_${idx}`} style={styles.subPromptRow}>
              {(scriptMode === "both" || scriptMode === "latin") && Boolean(sp.latin) && (
                <Text style={[styles.subPromptLat, { color: theme.textPrimary }]}>
                  {sp.latin}
                </Text>
              )}
              {(scriptMode === "both" || scriptMode === "serto") && Boolean(sp.serto) && (
                <Text style={[styles.subPromptSerto, { color: theme.textPrimary }]}>
                  {padSertoText(sp.serto)}
                </Text>
              )}
            </View>
          ))}
        </View>
      )}

      <View style={styles.actionRow}>
        {Boolean(row.questionNl) && !showAllNl && (
          <Pressable
            onPress={() => {
              Haptics.selectionAsync();
              setRevealNl((prev) => !prev);
            }}
            style={[
              styles.chip,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <Languages size={12} color={theme.textSecondary} />
            <Text style={[styles.chipText, { color: theme.textSecondary }]}>
              {nlVisible ? "Verberg NL" : "Vraag in NL"}
            </Text>
          </Pressable>
        )}

        {hasHint && (
          <Pressable
            onPress={() => {
              Haptics.selectionAsync();
              onOpenStoryParagraph(row.hintParagraphIndex as number);
            }}
            style={[
              styles.chip,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <BookOpen size={12} color={theme.primary} />
            <Text style={[styles.chipText, { color: theme.primary }]}>
              Bekijk in verhaal (deel {(row.hintParagraphIndex ?? 0) + 1})
            </Text>
          </Pressable>
        )}

        {Boolean(row.backgroundNoteNl) && (
          <Pressable
            onPress={() => {
              Haptics.selectionAsync();
              setRevealBg((prev) => !prev);
            }}
            style={[
              styles.chip,
              {
                backgroundColor: revealBg ? theme.primarySoft : theme.surface,
                borderColor: revealBg ? theme.primary : theme.border,
              },
            ]}
          >
            <Info size={12} color={revealBg ? theme.primary : theme.textSecondary} />
            <Text
              style={[
                styles.chipText,
                { color: revealBg ? theme.primary : theme.textSecondary },
              ]}
            >
              Achtergrond
            </Text>
          </Pressable>
        )}

        {Boolean(row.answerNl) && (
          <Pressable
            onPress={() => {
              Haptics.selectionAsync();
              setRevealAnswer((prev) => !prev);
              setExpanded(true);
            }}
            style={[
              styles.chip,
              {
                backgroundColor: revealAnswer ? theme.primarySoft : theme.surface,
                borderColor: revealAnswer ? theme.primary : theme.border,
              },
            ]}
          >
            {revealAnswer ? (
              <EyeOff size={12} color={theme.primary} />
            ) : (
              <Eye size={12} color={theme.textSecondary} />
            )}
            <Text
              style={[
                styles.chipText,
                { color: revealAnswer ? theme.primary : theme.textSecondary },
              ]}
            >
              {revealAnswer ? "Verberg antwoord" : "Toon antwoord"}
            </Text>
          </Pressable>
        )}
      </View>

      {revealBg && Boolean(row.backgroundNoteNl) && (
        <View
          style={[
            styles.noteBox,
            { backgroundColor: theme.surface, borderLeftColor: theme.primary },
          ]}
        >
          <Text style={[styles.boxLabel, { color: theme.primary }]}>Achtergrondinformatie</Text>
          <Text style={[styles.boxText, { color: theme.textSecondary }]}>
            {row.backgroundNoteNl}
          </Text>
        </View>
      )}

      {revealAnswer && Boolean(row.answerNl) && (
        <View
          style={[
            styles.answerBox,
            { backgroundColor: theme.oliveSoft, borderColor: theme.olive },
          ]}
        >
          <Text style={[styles.boxLabel, { color: theme.olive }]}>Modelantwoord</Text>
          <Text style={[styles.boxText, { color: theme.textPrimary }]}>{row.answerNl}</Text>
        </View>
      )}

      {showEval && (
        <View style={[styles.evalRow, { borderTopColor: theme.border }]}>
          <Pressable
            onPress={() => onSetStatus(qKey, "understood")}
            style={[
              styles.evalBtn,
              {
                backgroundColor: status === "understood" ? theme.oliveSoft : theme.surface,
                borderColor: status === "understood" ? theme.olive : theme.border,
              },
            ]}
          >
            <CheckCircle2
              size={14}
              color={status === "understood" ? theme.olive : theme.textMuted}
            />
            <Text
              style={[
                styles.evalText,
                { color: status === "understood" ? theme.olive : theme.textSecondary },
              ]}
            >
              Begrepen
            </Text>
          </Pressable>

          <Pressable
            onPress={() => onSetStatus(qKey, "practice")}
            style={[
              styles.evalBtn,
              {
                backgroundColor: status === "practice" ? theme.primarySoft : theme.surface,
                borderColor: status === "practice" ? theme.primary : theme.border,
              },
            ]}
          >
            <RotateCcw
              size={14}
              color={status === "practice" ? theme.primary : theme.textMuted}
            />
            <Text
              style={[
                styles.evalText,
                { color: status === "practice" ? theme.primary : theme.textSecondary },
              ]}
            >
              Nog oefenen
            </Text>
          </Pressable>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  bodyPressable: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  bodyMain: { flex: 1, gap: 4 },
  statusCol: { alignItems: "center", gap: 6, paddingTop: 2 },
  qLatin: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 14, lineHeight: 20 },
  qSerto: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 21,
    lineHeight: 35,
    paddingHorizontal: 4,
    includeFontPadding: true,
    writingDirection: "rtl",
    textAlign: "right",
  },
  qNl: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 13.5, lineHeight: 20, marginTop: 2 },
  subPromptList: {
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 10,
    gap: 6,
  },
  subPromptRow: { gap: 2 },
  subPromptLat: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 12.5, lineHeight: 18 },
  subPromptSerto: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 18,
    lineHeight: 30,
    paddingHorizontal: 4,
    includeFontPadding: true,
    writingDirection: "rtl",
    textAlign: "right",
  },
  actionRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  chipText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 11.5 },
  noteBox: {
    borderRadius: 10,
    borderLeftWidth: 3,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 3,
  },
  answerBox: {
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 9,
    gap: 3,
  },
  boxLabel: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 10.5,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  boxText: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 13, lineHeight: 19 },
  evalRow: {
    flexDirection: "row",
    gap: 8,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  evalBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: 10,
    borderWidth: 1,
    paddingVertical: 8,
  },
  evalText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 12 },
});
