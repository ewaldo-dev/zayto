/** Answers the questions of a script lesson with what its own intro cards taught. */

const SYRIAC = /[\u0700-\u074f]/;
const clean = (text) => text.replaceAll("\u2009", "").trim();

/** Remembers the letter of an intro card in `learned`, a map from name to glyph. */
export function learnFromIntro(nodes, learned) {
  const name = nodes.map(({ text }) => /^Naam: (.+)$/.exec(text)?.[1]).find(Boolean);
  const glyph = nodes.map(({ text }) => clean(text)).find((text) => SYRIAC.test(text));
  if (name && glyph) learned.set(name, glyph);
}

/** The option to tap for the question on screen, or null when the lesson did not teach it. */
export function pickLearnedOption(nodes, learned) {
  const firstOption = nodes.findIndex(({ id }) => id.startsWith("script-option-"));
  if (firstOption < 0) return null;
  const question = nodes.slice(0, firstOption).map(({ text }) => clean(text));
  const options = nodes.filter(({ id }) => id.startsWith("script-option-"));
  for (const [name, glyph] of learned) {
    if (question.some((text) => text.includes(`"${name}"`))) {
      return options.find(({ description }) => clean(description) === glyph) ?? null;
    }
    if (question.includes(glyph)) {
      return options.find(({ description }) => description.endsWith(`, ${name}`)) ?? null;
    }
  }
  return null;
}
