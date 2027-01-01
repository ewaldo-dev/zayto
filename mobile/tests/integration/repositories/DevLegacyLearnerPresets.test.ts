import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/sql-js";
import { openBundledDbCopy } from "../../../scripts/device/presetSeedSql";
import * as schema from "../../../src/db/schema";
import {
  computeProfileFingerprint,
  resolveDevExperienceConfig,
} from "../../../src/dev/devConfigResolver";
import { DevSeedRepository } from "../../../src/dev/DevSeedRepository";
import { evaluateExam } from "../../../src/features/exam/engine/examEvaluator";
import { tryRestoreExamSession } from "../../../src/features/exam/model/examSessionRestore";

jest.mock("../../../src/db/client", () => ({ getDb: jest.fn() }));

const NOW = new Date("2026-12-29T12:00:00.000Z");

/** Learners of the old path that a later path change must not break. */
async function seed(preset: string) {
  const db = drizzle(await openBundledDbCopy(), { schema });
  const profile = resolveDevExperienceConfig({ enabled: true, preset: preset as never }, {});
  new DevSeedRepository(db as never).applyProfile(
    profile,
    computeProfileFingerprint(profile),
    NOW
  );
  const passedKeys = db
    .select()
    .from(schema.examResults)
    .where(eq(schema.examResults.passed, 1))
    .all()
    .map((row) => row.examKey);
  return { db, profile, passedKeys };
}

const lessonIdAt = (db: Awaited<ReturnType<typeof seed>>["db"], order: number) =>
  db.select().from(schema.lessons).where(eq(schema.lessons.orderIndex, order)).get()!.id;

describe("presets for learners of the old path", () => {
  test("phase_4_done has passed chapter 19 and four phase exams", async () => {
    const { db, passedKeys } = await seed("phase_4_done");

    expect(passedKeys).toContain(`chapter_${lessonIdAt(db, 19)}`);
    expect(passedKeys.filter((key) => /^phase_\d+$/.test(key)).sort()).toEqual([
      "phase_1",
      "phase_2",
      "phase_3",
      "phase_4",
    ]);
  });

  test("two_exams_open leaves two chapters waiting for their exam", async () => {
    const { db, profile, passedKeys } = await seed("two_exams_open");

    expect(profile.chapters).toMatchObject({ 5: "ready_for_exam", 6: "ready_for_exam" });
    expect(passedKeys).not.toContain(`chapter_${lessonIdAt(db, 5)}`);
    expect(passedKeys).not.toContain(`chapter_${lessonIdAt(db, 6)}`);
  });

  test("exam_half_done stores a chapter exam that can still be resumed", async () => {
    const { db } = await seed("exam_half_done");

    const rows = db.select().from(schema.examSessions).all();
    expect(rows).toHaveLength(1);
    expect(rows[0].examKey).toBe(`chapter_${lessonIdAt(db, 3)}`);
    const restored = tryRestoreExamSession(
      { ...rows[0], examLevel: rows[0].examLevel! },
      evaluateExam as never,
      NOW.getTime()
    );
    expect(restored?.questions).toHaveLength(12);
    expect(restored?.currentIndex).toBe(5);
    expect(restored?.shouldFinalizeInitial).toBe(false);
  });

  test("phase_exam_half_done stores a phase exam that can still be resumed", async () => {
    const { db, passedKeys } = await seed("phase_exam_half_done");

    expect(passedKeys).not.toContain("phase_1");
    const rows = db.select().from(schema.examSessions).all();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ examKey: "phase_1", examType: "phase" });
    const restored = tryRestoreExamSession(
      { ...rows[0], examLevel: rows[0].examLevel! },
      evaluateExam as never,
      NOW.getTime()
    );
    expect(restored?.questions).toHaveLength(20);
    expect(restored?.currentIndex).toBe(8);
    expect(restored?.shouldFinalizeInitial).toBe(false);
  });
});
