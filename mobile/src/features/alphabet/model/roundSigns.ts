import { alphabetRepository } from "../../../core/db/repositories";
import { buildLetterIntroCard, buildVowelIntroCard } from "../engine/scriptIntroCardBuilder";
import type { ScriptIntroCard } from "../engine/scriptCurriculum";
import type { ScriptRoundDefinition } from "../engine/scriptRounds";

/** A letter or vowel with its sound, as a small tile. */
export type RoundSign = Pick<ScriptIntroCard, "id" | "sertoMain" | "soundDisplay">;

/** The signs of a letter round, in teaching order. */
export function readRoundSigns({ orders, vowelIds }: ScriptRoundDefinition): RoundSign[] {
  if (vowelIds.length > 0) {
    const vowels = alphabetRepository.getAllVowels();
    return vowelIds.flatMap((id) => {
      const vowel = vowels.find((item) => item.id === id);
      return vowel ? [buildVowelIntroCard(vowel)] : [];
    });
  }
  const letters = alphabetRepository.getAllLetters("syriac");
  return orders.flatMap((order) => {
    const letter = letters.find((item) => item.orderSyriac === order);
    return letter ? [buildLetterIntroCard(letter)] : [];
  });
}
