import { createTestDrizzleDb } from "../../setup/createTestDrizzleDb";
import { ScriptSpeakingRepository } from "../../../src/core/db/repositories";
import { appMeta } from "../../../src/db/schema";

describe("ScriptSpeakingRepository", () => {
  test("returns unspoken defaults and persists confident / needs_practice outcomes", async () => {
    const { db } = await createTestDrizzleDb();
    const repo = new ScriptSpeakingRepository(db as any);

    expect(repo.getItemState("alpha_01_a")).toEqual({
      status: "unspoken",
      attempts: 0,
      confidentCount: 0,
      pinned: false,
      deferred: false,
      lastPracticedAt: null,
    });

    const first = repo.recordSpeakingOutcome("alpha_01_a", "needs_practice");
    expect(first.status).toBe("needs_practice");
    expect(first.attempts).toBe(1);
    expect(first.confidentCount).toBe(0);
    expect(first.deferred).toBe(false);
    expect(first.lastPracticedAt).not.toBeNull();

    const second = repo.recordSpeakingOutcome("alpha_01_a", "confident");
    expect(second.status).toBe("confident");
    expect(second.attempts).toBe(2);
    expect(second.confidentCount).toBe(1);
  });

  test("marks deferred without raising status and clears deferred once spoken", async () => {
    const { db } = await createTestDrizzleDb();
    const repo = new ScriptSpeakingRepository(db as any);

    const deferred = repo.markDeferred("alpha_04_g");
    expect(deferred.status).toBe("unspoken");
    expect(deferred.attempts).toBe(0);
    expect(deferred.deferred).toBe(true);

    const spoken = repo.recordSpeakingOutcome("alpha_04_g", "confident");
    expect(spoken.deferred).toBe(false);
    expect(spoken.status).toBe("confident");
  });

  test("toggles pinned state and aggregates summary counts accurately", async () => {
    const { db } = await createTestDrizzleDb();
    const repo = new ScriptSpeakingRepository(db as any);

    expect(repo.togglePinned("alpha_13_sym")).toBe(true);
    expect(repo.getItemState("alpha_13_sym").pinned).toBe(true);
    expect(repo.togglePinned("alpha_13_sym")).toBe(false);
    expect(repo.togglePinned("alpha_22_c")).toBe(true);

    repo.recordSpeakingOutcome("alpha_01_a", "confident");
    repo.recordSpeakingOutcome("alpha_02_b", "needs_practice");
    repo.markDeferred("alpha_04_g");

    const summary = repo.getSpeakingSummary([
      "alpha_01_a",
      "alpha_02_b",
      "alpha_04_g",
      "alpha_22_c",
    ]);
    expect(summary).toEqual({
      totalCount: 4,
      spokenCount: 2,
      confidentCount: 1,
      needsPracticeCount: 1,
      deferredIds: ["alpha_04_g"],
      pinnedIds: ["alpha_22_c"],
      unspokenIds: ["alpha_04_g", "alpha_22_c"],
    });
  });

  test("recovers gracefully from corrupt JSON in app_meta", async () => {
    const { db } = await createTestDrizzleDb();
    const repo = new ScriptSpeakingRepository(db as any);

    db.insert(appMeta).values({ key: "script_speaking_state_v1", value: "{corrupt" }).run();

    expect(repo.getAllStates()).toEqual({});
  });
});
