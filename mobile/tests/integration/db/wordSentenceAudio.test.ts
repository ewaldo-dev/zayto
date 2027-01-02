import { drizzle } from "drizzle-orm/sql-js";
import { wordRepository } from "../../../src/core/db/repositories";
import { getDb } from "../../../src/db/client";
import * as schema from "../../../src/db/schema";
import { SENTENCE_BY_SILENT_WORD } from "../../../src/engine/wordSentenceAudio";
import { openBundledDbCopy } from "../../../scripts/device/presetSeedSql";

jest.mock("../../../src/db/client", () => ({ getDb: jest.fn() }));

it("plays each of the three words in a real sentence with a recording", async () => {
  const sqlDb = await openBundledDbCopy();
  jest.mocked(getDb).mockReturnValue(drizzle(sqlDb, { schema }) as never);
  const entries = Object.entries(SENTENCE_BY_SILENT_WORD);
  expect(entries).toHaveLength(3);
  for (const [wordId, sentenceId] of entries) {
    const [word] = wordRepository.getByIds([wordId]);
    const sentence = wordRepository.getSentenceWithWord(wordId);
    expect(word?.audioUrl).toBeFalsy();
    expect(sentence?.id).toBe(sentenceId);
    expect(sentence?.suraytLat).toContain(word!.suraytLat);
    expect(sentence?.audioUrl).toMatch(/^https:/);
  }

  const [wordId, sentenceId] = entries[0]!;
  sqlDb.run("UPDATE sentences SET audio_url = NULL, audio_alt_url = NULL WHERE id = ?", [
    sentenceId,
  ]);
  expect(wordRepository.getSentenceWithWord(wordId)).toBeNull();
  expect(wordRepository.getSentenceWithWord("w_other")).toBeNull();
  sqlDb.close();
});
