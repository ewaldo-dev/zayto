import { useCallback, useRef, useState } from "react";
import { useRouter } from "expo-router";
import { analyticsRepository, missedWordsRepository } from "../../../core/db/repositories";
import { useRefreshOnReturn } from "../../../hooks/useRefreshOnReturn";
import { buildMissedWordsHref, limitMissedWords } from "../../review/model/reviewSessionRoute";

/** Words that went wrong on their first try in one round, and when the last one did. */
export interface MissedLessonWords {
  wordIds: readonly string[];
  missedAtMs: number;
}

export interface MissedWordsPractice {
  /** Words that the next mistakes round holds; 0 when there is nothing to offer. */
  openCount: number;
  /** All missed words once none is open any more, otherwise 0. */
  practicedCount: number;
  openPractice: () => void;
}

interface PracticeState {
  openIds: string[];
  practicedCount: number;
}

const NOTHING_MISSED: PracticeState = { openIds: [], practicedCount: 0 };

/** Counts only words whose card really loads, so the button never promises more than the round. */
function readPracticeState(missed: MissedLessonWords | null): PracticeState {
  if (!missed?.wordIds.length) return NOTHING_MISSED;
  try {
    const cards = analyticsRepository.getReviewCardsByIds(missed.wordIds);
    const wordIds = cards.map(({ word }) => word.id);
    const openIds = missedWordsRepository.filterUnrecovered(wordIds, missed.missedAtMs);
    return {
      openIds: limitMissedWords(openIds),
      practicedCount: openIds.length ? 0 : wordIds.length,
    };
  } catch {
    return NOTHING_MISSED;
  }
}

/** Mistakes of a finished lesson; pass `null` while there is nothing to offer. */
export function useMissedWordsPractice(missed: MissedLessonWords | null): MissedWordsPractice {
  const router = useRouter();
  const isOpeningRef = useRef(false);
  const [state, setState] = useState(() => ({ missed, practice: readPracticeState(missed) }));
  if (state.missed !== missed) {
    setState({ missed, practice: readPracticeState(missed) });
  }
  const { openIds, practicedCount } = state.practice;

  useRefreshOnReturn(
    useCallback(() => {
      isOpeningRef.current = false;
      setState({ missed, practice: readPracticeState(missed) });
    }, [missed])
  );

  const openPractice = useCallback(() => {
    if (!openIds.length || isOpeningRef.current) return;
    isOpeningRef.current = true;
    router.push(buildMissedWordsHref(openIds, "lesson"));
  }, [openIds, router]);

  return { openCount: openIds.length, practicedCount, openPractice };
}
