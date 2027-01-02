import { hasPlayableAudio } from "../../../engine/audioSequenceModel";
import { shuffle } from "../../../core/utils/arrayUtils";
import { SentenceRow, WordRow } from "../../../db/schema";
import {
  buildLengthMatchedDialogueOptions,
  MAX_DISTRACTOR_WORD_DELTA,
} from "../../../engine/dialogueSelector";
import { isSameWordMeaning } from "../../../engine/dutchMeaningModel";
import type {
  ExamOption,
  WordExamQuestion,
  WordExamQuestionType,
} from "../../../engine/examEngine";
import {
  buildSertoTileChunks,
  pickPhonologicalDistractors,
  splitSertoGraphemes,
} from "../../../engine/suraytLinguistics";

export const CHAPTER_EXAM_MODALITIES: readonly WordExamQuestionType[] = [
  "serto_only_to_nl",
  "audio_only",
  "nl_to_surayt_type",
  "serto_tile_build",
  "serto_only_to_nl",
  "audio_only",
  "nl_to_surayt_type",
  "serto_tile_build",
  "serto_only_to_nl",
  "audio_only",
  "nl_to_surayt_type",
  "serto_tile_build",
];

export const PHASE_EXAM_MODALITIES: readonly WordExamQuestionType[] = [
  "serto_only_to_nl",
  "audio_only",
  "nl_to_surayt_type",
  "serto_tile_build",
  "nl_to_surayt_type",
  "serto_only_to_nl",
  "audio_only",
  "serto_tile_build",
  "nl_to_surayt_type",
  "serto_tile_build",
  "serto_only_to_nl",
  "audio_only",
  "nl_to_surayt_type",
  "serto_tile_build",
  "nl_to_surayt_type",
  "serto_only_to_nl",
  "audio_only",
  "serto_tile_build",
  "audio_only",
  "nl_to_surayt_type",
];

export function buildExamOptions(
  target: WordRow,
  pool: WordRow[],
  usePhonological: boolean,
  usedOptionWordIds: Set<string>,
  qSeq: number
): ExamOption[] {
  const unusedPool = pool.filter((w) => w.id !== target.id && !usedOptionWordIds.has(w.id));
  const effectivePool = unusedPool.length >= 6 ? unusedPool : pool;

  let distractors: WordRow[] = [];
  const sameAnswerAsChosen = (cand: WordRow) =>
    [target, ...distractors].some((w) => isSameWordMeaning(w.translationNl, cand.translationNl));
  if (usePhonological) {
    distractors = pickPhonologicalDistractors(target, effectivePool, 3);
  } else {
    const targetLat = target.suraytLat.trim().toLowerCase();
    const seenLat = new Set<string>([targetLat]);

    const candidates = shuffle(effectivePool).sort((a, b) => {
      const posA = a.partOfSpeech && a.partOfSpeech === target.partOfSpeech ? 1 : 0;
      const posB = b.partOfSpeech && b.partOfSpeech === target.partOfSpeech ? 1 : 0;
      if (posB !== posA) return posB - posA;
      const lenDiffA = Math.abs(a.translationNl.length - target.translationNl.length);
      const lenDiffB = Math.abs(b.translationNl.length - target.translationNl.length);
      return lenDiffA - lenDiffB;
    });

    for (const c of candidates) {
      if (c.id === target.id) continue;
      const latKey = c.suraytLat.trim().toLowerCase();
      if (!c.translationNl.trim() || !latKey || seenLat.has(latKey)) continue;
      if (sameAnswerAsChosen(c)) continue;
      seenLat.add(latKey);
      distractors.push(c);
      if (distractors.length === 3) break;
    }
  }

  if (distractors.length < 3) {
    const seenIds = new Set([target.id, ...distractors.map((d) => d.id)]);
    const seenLat = new Set([
      target.suraytLat.trim().toLowerCase(),
      ...distractors.map((d) => d.suraytLat.trim().toLowerCase()),
    ]);
    for (const c of shuffle(pool)) {
      if (seenIds.has(c.id)) continue;
      const latKey = c.suraytLat.trim().toLowerCase();
      if (!c.translationNl.trim() || !latKey || seenLat.has(latKey) || sameAnswerAsChosen(c)) {
        continue;
      }
      seenIds.add(c.id);
      seenLat.add(latKey);
      distractors.push(c);
      if (distractors.length === 3) break;
    }
  }

  for (const d of distractors) usedOptionWordIds.add(d.id);
  usedOptionWordIds.add(target.id);

  return shuffle([target, ...distractors]).map((w, idx) => ({
    id: `exopt_${qSeq}_${idx}_${w.id}`,
    wordId: w.id,
    labelPrimary: w.translationNl,
    isCorrect: w.id === target.id,
  }));
}

export function buildDialogueExamOptions(
  target: SentenceRow,
  allSentences: SentenceRow[],
  qSeq: number
): ExamOption[] {
  return buildLengthMatchedDialogueOptions(
    target,
    allSentences,
    `exdopt_${qSeq}`,
    true,
    MAX_DISTRACTOR_WORD_DELTA
  );
}

/** Extra tiles in the joined shape of their own word, so they look like the real ones. */
export function pickExtraSertoDistractorTiles(
  target: WordRow,
  pool: WordRow[],
  count = 2
): string[] {
  const targetChunks = buildSertoTileChunks(target.suraytSerto);
  const seenRaw = new Set(targetChunks.map((c) => c.raw));
  const wantSingle = splitSertoGraphemes(target.suraytSerto).length <= 4;

  const extras: string[] = [];
  for (const cand of shuffle(pool)) {
    if (cand.id === target.id) continue;
    const candChunks = buildSertoTileChunks(cand.suraytSerto);
    for (const chunk of shuffle(candChunks)) {
      const chunkLen = splitSertoGraphemes(chunk.raw).length;
      if (wantSingle && chunkLen > 1) continue;
      if (!wantSingle && chunkLen < 2 && candChunks.length > 2) continue;
      if (seenRaw.has(chunk.raw)) continue;
      seenRaw.add(chunk.raw);
      extras.push(chunk.display);
      if (extras.length >= count) return extras;
    }
  }

  for (const cand of shuffle(pool)) {
    if (cand.id === target.id) continue;
    for (const chunk of buildSertoTileChunks(cand.suraytSerto)) {
      if (!seenRaw.has(chunk.raw)) {
        seenRaw.add(chunk.raw);
        extras.push(chunk.display);
        if (extras.length >= count) return extras;
      }
    }
  }
  return extras;
}

export function buildQuestionForWord(
  word: WordRow,
  desiredType: WordExamQuestionType,
  pool: WordRow[],
  usedOptionWordIds: Set<string>,
  qSeq: number
): WordExamQuestion {
  let type: WordExamQuestionType = desiredType;
  const graphemes = splitSertoGraphemes(word.suraytSerto);

  if (type === "serto_tile_build" && (graphemes.length < 2 || graphemes.length > 9)) {
    type = "nl_to_surayt_type";
  }
  if (type === "audio_only" && !hasPlayableAudio(word)) {
    type = "serto_only_to_nl";
  }

  if (type === "serto_tile_build") {
    return {
      id: `q_${qSeq}_${type}_${word.id}`,
      type,
      pillar: "production",
      word,
      options: [],
      extraDistractorTiles: pickExtraSertoDistractorTiles(word, pool, 2),
    };
  }

  if (type === "nl_to_surayt_type") {
    return {
      id: `q_${qSeq}_${type}_${word.id}`,
      type,
      pillar: "production",
      word,
      options: [],
    };
  }

  const isAudio = type === "audio_only";
  return {
    id: `q_${qSeq}_${type}_${word.id}`,
    type,
    pillar: isAudio ? "listening" : "serto_reading",
    word,
    options: buildExamOptions(word, pool, isAudio, usedOptionWordIds, qSeq),
  };
}
