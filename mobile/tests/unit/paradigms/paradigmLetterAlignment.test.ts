import { splitSertoGraphemes } from "../../../src/engine/suraytLinguistics";
import {
  alignLatinLetters,
  alignSertoLetters,
  splitLatinLetters,
  type LetterAlignmentOp,
} from "../../../src/features/paradigms/model/paradigmLetterAlignment";

function show(ops: readonly LetterAlignmentOp[]): string {
  return ops
    .map((op) => {
      if (op.type === "keep") return op.to;
      if (op.type === "change") return `${op.from}>${op.to}`;
      return op.type === "add" ? `+${op.to}` : `-${op.from}`;
    })
    .join(" ");
}

const latin = (from: string, to: string) =>
  show(alignLatinLetters(splitLatinLetters(from), splitLatinLetters(to)));
const serto = (from: string, to: string) =>
  show(alignSertoLetters(splitSertoGraphemes(from), splitSertoGraphemes(to)));

describe("paradigmLetterAlignment", () => {
  test("keeps the root consonants in place in Latin", () => {
    expect(latin("goraš", "guršo")).toBe("g o>u r -a š +o");
    expect(latin("cowad", "cawdo")).toBe("c o>a w -a d +o");
    expect(latin("kom", "këm")).toBe("k o>ë m");
    expect(latin("grëš", "grëšš")).toBe("g r ë š +š");
    expect(latin("ḥawr", "ḥwar")).toBe("ḥ -a w +a r");
  });

  test("treats a Serto letter with another vowel sign as the same letter", () => {
    expect(serto("ܥܳܘܰܕ", "ܥܰܘܕܐ")).toBe("ܥܳ>ܥܰ ܘܰ>ܘ ܕ +ܐ");
    expect(serto("ܓܳܪܰܫ", "ܓܘܪܫܐ")).toBe("ܓܳ>ܓ +ܘ ܪܰ>ܪ ܫ +ܐ");
  });
});
