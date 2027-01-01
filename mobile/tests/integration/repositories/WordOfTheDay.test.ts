import { createTestDrizzleDb } from "../../setup/createTestDrizzleDb";
import { WordRepository } from "../../../src/core/db/repositories";
import { words } from "../../../src/db/schema";

function makeWord(id: string, suraytLat: string, translationNl: string, audioUrl: string | null) {
  return {
    id,
    suraytLat,
    suraytLatSearch: suraytLat,
    suraytSerto: "ܫܠܳܡܐ",
    suraytSertoUnvocalized: "ܫܠܡܐ",
    partOfSpeech: "noun",
    translationNl,
    translationEn: id,
    translationDe: "",
    category: "alledaags",
    audioUrl,
  };
}

const AUDIO = "https://example.com/a.mp3";

async function seed(rows: ReturnType<typeof makeWord>[]) {
  const { db } = await createTestDrizzleDb();
  db.insert(words).values(rows).run();
  return new WordRepository(db);
}

/** One call per day of a month, so every eligible word gets its turn. */
const pickedIds = (repository: WordRepository) =>
  new Set(
    Array.from(
      { length: 28 },
      (_, day) => repository.getWordOfTheDay(new Date(2027, 0, day + 1))?.id
    )
  );

describe("WordRepository.getWordOfTheDay", () => {
  test("only picks short words with audio, so the card stays compact", async () => {
    const repository = await seed([
      makeWord("fits", "bayto", "huis", AUDIO),
      makeWord("fits_at_limit", "a".repeat(25), "b".repeat(35), AUDIO),
      makeWord("long_surayt", "a".repeat(26), "huis", AUDIO),
      makeWord("long_dutch", "bayto", "b".repeat(36), AUDIO),
      makeWord("silent", "bayto", "huis", null),
    ]);

    expect(pickedIds(repository)).toEqual(new Set(["fits", "fits_at_limit"]));
  });

  test("returns null when no word is short enough", async () => {
    const repository = await seed([makeWord("long_dutch", "bayto", "b".repeat(36), AUDIO)]);

    expect(repository.getWordOfTheDay()).toBeNull();
  });
});
