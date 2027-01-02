import type { WordRow } from "../../../src/db/schema";
import { isSertoOpen } from "../../../src/engine/scriptReadiness";
import { findOpenedWords } from "../../../src/features/alphabet/model/openedWordsModel";

const word = (id: string, suraytSerto: string, audioUrl: string | null = null) =>
  ({ id, suraytSerto, suraytLat: id, translationNl: id, audioUrl, audioAltUrl: null }) as WordRow;
const knows =
  (...orders: number[]) =>
  (serto: string | null | undefined) =>
    isSertoOpen(serto, new Set(orders));

// Olaf 1, Beth 2, Dolath 7.
const abo = word("abo", "\u0710\u0712\u0710");
const ado = word("ado", "\u0710\u0715\u0710", "ado.mp3");

test("only words that this round opened count, and words with sound go first", () => {
  expect(findOpenedWords([abo, ado], knows(), knows(1, 2, 7))).toEqual({
    shown: [ado, abo],
    otherCount: 0,
  });
  expect(findOpenedWords([abo, ado], knows(1, 2), knows(1, 2, 7)).shown).toEqual([ado]);
  expect(findOpenedWords([abo, ado], knows(1, 2, 7), knows(1, 2, 7)).shown).toEqual([]);
});

test("shows three words at most, never the same text twice, and counts the rest", () => {
  const more = ["\u0710\u0712", "\u0712\u0710", "\u0712\u0712"].map((s, i) => word(`w${i}`, s));
  const twin = word("twin", abo.suraytSerto);
  const result = findOpenedWords([abo, twin, ado, ...more], knows(), knows(1, 2, 7));
  expect(result.shown.map((w) => w.id)).toEqual(["ado", "abo", "w0"]);
  expect(result.otherCount).toBe(2);
});
