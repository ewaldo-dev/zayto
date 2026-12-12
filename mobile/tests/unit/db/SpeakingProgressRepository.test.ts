import { createTestDrizzleDb } from "../../setup/createTestDrizzleDb";
import { SpeakingProgressRepository } from "../../../src/core/db/repositories";
import { appMeta } from "../../../src/db/schema";

describe("SpeakingProgressRepository", () => {
  test("persists outcomes, pins, and deferred flags across letters, vowels, and words", async () => {
    const { db } = await createTestDrizzleDb();
    const repo = new SpeakingProgressRepository(db as any);

    repo.recordOutcome("w_01", "word", "needs_practice");
    repo.markDeferred("w_02", "word");
    repo.togglePinned("w_03", "word");
    repo.recordOutcome("alpha_01_a", "letter", "confident");

    const wordStates = repo.getStatesByIds(["w_01", "w_02", "w_03"]);
    expect(wordStates.w_01.status).toBe("needs_practice");
    expect(wordStates.w_02.deferred).toBe(true);
    expect(wordStates.w_03.pinned).toBe(true);

    const catchUpWordIds = repo.getCatchUpIds(["word"], 6);
    expect(catchUpWordIds).toEqual(["w_02", "w_03", "w_01"]);

    const wordSummary = repo.getTrackedSummaryByKinds(["word"]);
    expect(wordSummary.deferredIds).toEqual(["w_02"]);
    expect(wordSummary.pinnedIds).toEqual(["w_03"]);
    expect(wordSummary.needsPracticeCount).toBe(1);
    expect(wordSummary.spokenCount).toBe(1);
  });

  test("migrates legacy script_speaking_state_v1 from app_meta once without data loss", async () => {
    const { db } = await createTestDrizzleDb();
    db.insert(appMeta)
      .values({
        key: "script_speaking_state_v1",
        value: JSON.stringify({
          alpha_01_a: {
            status: "confident",
            attempts: 2,
            confidentCount: 2,
            pinned: true,
            deferred: false,
            lastPracticedAt: 123456,
          },
          vowel_surayt_06: {
            status: "unspoken",
            attempts: 0,
            confidentCount: 0,
            pinned: false,
            deferred: true,
            lastPracticedAt: null,
          },
        }),
      })
      .run();

    const repo = new SpeakingProgressRepository(db as any);
    const letterState = repo.getItemState("alpha_01_a");
    const vowelState = repo.getItemState("vowel_surayt_06");

    expect(letterState.status).toBe("confident");
    expect(letterState.pinned).toBe(true);
    expect(letterState.attempts).toBe(2);
    expect(vowelState.deferred).toBe(true);
    expect(repo.getCatchUpIds(["vowel"], 5)).toEqual(["vowel_surayt_06"]);
  });

  test("retries legacy migration if an earlier DB call fails", async () => {
    const { db } = await createTestDrizzleDb();
    db.insert(appMeta)
      .values({
        key: "script_speaking_state_v1",
        value: JSON.stringify({
          alpha_02_b: {
            status: "confident",
            attempts: 3,
            confidentCount: 2,
            pinned: false,
            deferred: false,
            lastPracticedAt: 999,
          },
        }),
      })
      .run();

    let shouldFail = true;
    const flakyDb = new Proxy(db, {
      get(target, prop, receiver) {
        if (prop === "select" && shouldFail) {
          return () => {
            throw new Error("Transient DB error");
          };
        }
        return Reflect.get(target, prop, receiver);
      },
    });

    const repo = new SpeakingProgressRepository(flakyDb as any);
    expect(() => repo.getItemState("alpha_02_b")).toThrow("Transient DB error");

    shouldFail = false;
    const migrated = repo.getItemState("alpha_02_b");
    expect(migrated.status).toBe("confident");
    expect(migrated.attempts).toBe(3);
  });
});
