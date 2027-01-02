import {
  buildSertoTileChunks,
  SYRIAC_RIGHT_JOIN_ONLY,
  splitSertoGraphemes,
} from "../../../src/engine/suraytLinguistics";
import { pickExtraSertoDistractorTiles } from "../../../src/features/exam/engine/examQuestionBuilder";
import { SAMPLE_WORDS } from "../../fixtures/words.fixture";

describe("extra Serto tiles in an exam", () => {
  const word = (id: string, suraytSerto: string) => ({ ...SAMPLE_WORDS[0], id, suraytSerto });

  test("have the joined shape that they have in their own word", () => {
    const target = word("t", "ܟܰܠܒܐ");
    const pool = [target, word("a", "ܡܣܓܢ"), word("b", "ܒܪܕܘ")];
    const shapes = new Set(
      pool.flatMap((w) => buildSertoTileChunks(w.suraytSerto).map((c) => c.display))
    );
    const seen = new Set<string>();
    for (let i = 0; i < 50; i += 1) {
      pickExtraSertoDistractorTiles(target, pool).forEach((tile) => seen.add(tile));
    }
    for (const tile of seen) {
      expect(shapes.has(tile)).toBe(true);
      const letters = splitSertoGraphemes(tile.split("\u200D").join(""));
      const last = letters[letters.length - 1].codePointAt(0) ?? 0;
      if (SYRIAC_RIGHT_JOIN_ONLY.has(last)) expect(tile.endsWith("\u200D")).toBe(false);
    }
    expect([...seen].some((tile) => tile.includes("\u200D"))).toBe(true);
  });
});
