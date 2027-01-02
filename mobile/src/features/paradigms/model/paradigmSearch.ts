import type {
  ParadigmFormEntry,
  ParadigmGroup,
} from "../../../core/db/repositories/ParadigmRepository";
import { levenshteinDistance } from "../../../engine/suraytLinguistics";
import {
  normalizeSearchText,
  normalizeSertoSearch,
  parseSearchQuery,
} from "../../dictionary/dictionarySearch";

export const MIN_PARADIGM_SEARCH_CHARS = 2;

const DUTCH_ZE_PREFIX_RE = /^ze\s+/;

function normalizeDutchPronounQuery(q: string): string {
  return q.replace(DUTCH_ZE_PREFIX_RE, "zij ");
}

interface IndexedParadigmForm {
  paradigmId: string;
  form: ParadigmFormEntry;
  latNorm: string;
  sertoNorm: string;
  nlNorm: string;
}

export interface IndexedParadigmGroup {
  group: ParadigmGroup;
  nameNlNorm: string;
  nameNlWords: string[];
  forms: IndexedParadigmForm[];
}

export interface ParadigmSearchMatch {
  group: ParadigmGroup;
  matchedParadigmId: string;
  matchedForm: ParadigmFormEntry | null;
  score: number;
}

export function buildParadigmSearchIndex(groups: ParadigmGroup[]): IndexedParadigmGroup[] {
  return groups.map((group) => {
    const primaryName = group.paradigms[0]?.paradigm.nameNl ?? "";
    const nameNlNorm = normalizeSearchText(primaryName);
    const nameNlWords = nameNlNorm.split(/[^a-z0-9']+/).filter(Boolean);
    const forms: IndexedParadigmForm[] = [];

    for (const entry of group.paradigms) {
      for (const form of entry.forms) {
        forms.push({
          paradigmId: entry.paradigm.id,
          form,
          latNorm: normalizeSearchText(form.suraytLat),
          sertoNorm: normalizeSertoSearch(form.suraytSerto),
          nlNorm: normalizeSearchText(form.translationNl),
        });
      }
    }

    return {
      group,
      nameNlNorm,
      nameNlWords,
      forms,
    };
  });
}

function scoreLatinForm(form: IndexedParadigmForm, q: string, qAlt: string): number {
  if (form.latNorm === q || form.nlNorm === q || form.nlNorm === qAlt) return 100;
  if (form.latNorm.startsWith(q)) return 85;
  if (form.nlNorm.startsWith(q) || form.nlNorm.startsWith(qAlt)) return 80;
  if (q.length >= 3 && (form.nlNorm.includes(q) || form.nlNorm.includes(qAlt))) return 60;
  if (q.length >= 3 && form.latNorm.includes(q)) return 55;
  return 0;
}

function scoreLatinTypoFallback(form: IndexedParadigmForm, q: string, qAlt: string): number {
  if (q.length < 4) return 0;
  if (
    Math.abs(form.nlNorm.length - qAlt.length) <= 1 &&
    levenshteinDistance(qAlt, form.nlNorm) <= 1
  ) {
    return 20;
  }
  if (
    Math.abs(form.latNorm.length - q.length) <= 1 &&
    levenshteinDistance(q, form.latNorm) <= 1
  ) {
    return 15;
  }
  return 0;
}

function scoreSertoForm(form: IndexedParadigmForm, q: string): number {
  if (!form.sertoNorm) return 0;
  if (form.sertoNorm === q) return 100;
  if (form.sertoNorm.startsWith(q)) return 80;
  if (q.length >= 2 && form.sertoNorm.includes(q)) return 50;
  return 0;
}

export function searchParadigmGroups(
  indexed: IndexedParadigmGroup[],
  rawQuery: string,
  options: { enforceMinLength?: boolean } = {}
): ParadigmSearchMatch[] {
  const { enforceMinLength = false } = options;
  const trimmed = rawQuery.trim();
  if (!trimmed) return [];
  if (enforceMinLength && trimmed.length < MIN_PARADIGM_SEARCH_CHARS) return [];

  const parsed = parseSearchQuery(trimmed);
  if (parsed.isEmpty) return [];

  const results: ParadigmSearchMatch[] = [];
  const latinAlt = parsed.hasSyriac ? "" : normalizeDutchPronounQuery(parsed.latin);

  for (const item of indexed) {
    let bestScore = 0;
    let bestParadigmId = item.group.initialParadigmId;
    let bestForm: ParadigmFormEntry | null = null;

    if (!parsed.hasSyriac) {
      const q = parsed.latin;
      if (item.nameNlNorm === q) {
        bestScore = 95;
      } else if (item.nameNlNorm.startsWith(q) || item.nameNlWords.some((w) => w.startsWith(q))) {
        bestScore = 75;
      } else if (q.length >= 3 && item.nameNlNorm.includes(q)) {
        bestScore = 50;
      }
    }

    for (const form of item.forms) {
      const formScore = parsed.hasSyriac
        ? scoreSertoForm(form, parsed.serto)
        : scoreLatinForm(form, parsed.latin, latinAlt);
      if (formScore > bestScore) {
        bestScore = formScore;
        bestParadigmId = form.paradigmId;
        bestForm = form.form;
      }
    }

    if (bestScore > 0) {
      results.push({
        group: {
          ...item.group,
          initialParadigmId: bestParadigmId,
          initialPerson: bestForm?.person ?? null,
        },
        matchedParadigmId: bestParadigmId,
        matchedForm: bestForm,
        score: bestScore,
      });
    }
  }

  if (results.length === 0 && !parsed.hasSyriac && parsed.latin.length >= 4) {
    for (const item of indexed) {
      let bestScore = 0;
      let bestParadigmId = item.group.initialParadigmId;
      let bestForm: ParadigmFormEntry | null = null;

      for (const form of item.forms) {
        const typoScore = scoreLatinTypoFallback(form, parsed.latin, latinAlt);
        if (typoScore > bestScore) {
          bestScore = typoScore;
          bestParadigmId = form.paradigmId;
          bestForm = form.form;
        }
      }

      if (bestScore > 0) {
        results.push({
          group: {
            ...item.group,
            initialParadigmId: bestParadigmId,
            initialPerson: bestForm?.person ?? null,
          },
          matchedParadigmId: bestParadigmId,
          matchedForm: bestForm,
          score: bestScore,
        });
      }
    }
  }

  results.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    const orderA = a.group.paradigms[0]?.paradigm.orderIndex ?? 0;
    const orderB = b.group.paradigms[0]?.paradigm.orderIndex ?? 0;
    return orderA - orderB;
  });

  return results;
}
