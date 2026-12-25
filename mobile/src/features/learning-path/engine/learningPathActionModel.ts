import type React from "react";
import { alphabetRepository } from "../../../core/db/repositories";
import type { WordRow } from "../../../db/schema";
import { cleanLatinDisplay, cleanSertoDisplay } from "../../../engine/suraytLinguistics";
import { formatVowelCarrierSerto } from "../../alphabet/engine/alphabetQuiz";
import type { ScriptLessonStatusItem } from "../../alphabet/engine/scriptCurriculum";

export interface LearningPathActionItem {
  key: string;
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
  haptic?: boolean;
  onPress: () => void;
}

export interface LearningPathListItem {
  id: string;
  primaryText: string;
  secondaryText?: string;
  serto: string;
  sertoPosition: "leading" | "trailing";
  audioUrl: string | null;
  audioAltUrl?: string | null;
  audioAccessibilityLabel?: string;
  rowPressPlaysAudio?: boolean;
}

export interface ScriptLessonPreviewEntry {
  id: string;
  serto: string;
  sound: string;
  nameLat: string;
  formsLabel?: string;
  audioUrl: string | null;
  audioAltUrl: string | null;
}

/**
 * Builds the character or vowel preview list for a script lesson stop.
 */
export function buildScriptLessonPreviewEntries(
  item: ScriptLessonStatusItem | null
): ScriptLessonPreviewEntry[] {
  if (!item) return [];

  if (item.lesson.mode === "vowels") {
    return alphabetRepository
      .getAllVowels()
      .filter((v) => v.system === "surayt" && Boolean(v.symbolSerto && v.latinValue))
      .map((v) => ({
        id: v.id,
        serto: formatVowelCarrierSerto(v.symbolSerto),
        sound: v.latinValue,
        nameLat: v.nameLat,
        audioUrl: v.audioUrl,
        audioAltUrl: v.audioAltUrl,
      }));
  }

  const targetSet = new Set(item.lesson.targetOrderSyriac);
  return alphabetRepository
    .getAllLetters("syriac")
    .filter((l) => targetSet.has(l.orderSyriac))
    .map((l) => ({
      id: l.id,
      serto: l.sertoIsolated,
      sound: l.latinChar,
      nameLat: l.nameLat,
      formsLabel:
        l.joiningType === "right_only" ? "Verbindt alleen rechts" : "Verbindt twee kanten op",
      audioUrl: l.audioUrl,
      audioAltUrl: l.audioAltUrl,
    }));
}

/**
 * Maps chapter WordRows into normalized LearningPathActionSheet list rows.
 */
export function mapChapterWordsToSheetItems(words: readonly WordRow[]): LearningPathListItem[] {
  return words.map((item) => {
    const latin = cleanLatinDisplay(item.suraytLat);
    return {
      id: item.id,
      primaryText: item.translationNl,
      secondaryText: latin,
      serto: cleanSertoDisplay(item.suraytSerto),
      sertoPosition: "trailing",
      audioUrl: item.audioUrl,
      audioAltUrl: item.audioAltUrl,
      audioAccessibilityLabel: `Beluister ${latin}`,
      rowPressPlaysAudio: false,
    };
  });
}

/**
 * Maps script lesson characters or vowels into normalized LearningPathActionSheet list rows.
 */
export function mapScriptEntriesToSheetItems(
  entries: readonly ScriptLessonPreviewEntry[]
): LearningPathListItem[] {
  return entries.map((entry) => ({
    id: entry.id,
    primaryText: `${entry.nameLat} ("${entry.sound}")`,
    secondaryText: entry.formsLabel,
    serto: entry.serto,
    sertoPosition: "leading",
    audioUrl: entry.audioUrl,
    audioAltUrl: entry.audioAltUrl,
    audioAccessibilityLabel: `Beluister ${entry.nameLat}`,
    rowPressPlaysAudio: true,
  }));
}
