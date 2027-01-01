import fs from "node:fs";
import path from "node:path";
import { drizzle } from "drizzle-orm/sql-js";
import { openBundledDbCopy } from "../../../scripts/device/presetSeedSql";
import { analyticsRepository, examRepository } from "../../../src/core/db/repositories";
import { getDb } from "../../../src/db/client";
import * as schema from "../../../src/db/schema";
import {
  computeProfileFingerprint,
  resolveDevExperienceConfig,
} from "../../../src/dev/devConfigResolver";
import { DevSeedRepository } from "../../../src/dev/DevSeedRepository";
import type { LearningNextAction } from "../../../src/engine/learningProgress";
import { readLearningProgress } from "../../../src/engine/learningProgressReader";
import {
  buildCurriculumParts,
  buildLearnPathHeaderSubtitle,
  buildPartMilestoneSubtitle,
  getActiveJumpTarget,
  shouldCollapsePartByDefault,
} from "../../../src/features/learning-path/engine/learnPathLayoutModel";
import {
  buildChapterNodeModel,
  resolvePhaseLockedForDisplay,
} from "../../../src/features/learning-path/engine/learnPathPhaseModel";
import { buildPassportStages } from "../../../src/features/stats/model/statsModel";

jest.mock("../../../src/db/client", () => ({ getDb: jest.fn() }));

/**
 * What learners on the current path see, recorded before the path moved to one definition. A
 * difference means that behaviour changed. Record again only on purpose:
 * `ZAYTO_WRITE_BASELINE=1 npx jest learningPathBaseline --watchAll=false`.
 */
const FIXTURE_DIR = path.resolve(__dirname, "../../fixtures/learning-path-baseline");
const NOW = new Date("2026-12-29T12:00:00.000Z");
const LEARNERS = [
  "fresh_onboarded",
  "welcome_back_script",
  "phase_1_done",
  "phase_2_done",
  "phase_4_done",
  "part_2_done",
  "almost_done",
  "advanced_all",
  "phase_skipped",
  "two_exams_open",
  "exam_half_done",
  "phase_exam_half_done",
] as const;

async function openLearner(preset: (typeof LEARNERS)[number]) {
  const sqlDb = await openBundledDbCopy();
  const db = drizzle(sqlDb, { schema });
  jest.mocked(getDb).mockReturnValue(db as never);
  const profile = resolveDevExperienceConfig({ enabled: true, preset }, {});
  new DevSeedRepository(db as never).applyProfile(
    profile,
    computeProfileFingerprint(profile),
    NOW
  );
  return sqlDb;
}

/** Keeps which lesson, phase, or session an action points to, without their full rows. */
function describeAction(action: LearningNextAction | null) {
  if (!action) return null;
  return JSON.parse(
    JSON.stringify(action, (key, value) => {
      if (/lesson$/i.test(key)) return value?.id ?? null;
      if (key === "phase") return value?.id ?? null;
      return value;
    })
  );
}

function describeLearner() {
  const progress = readLearningProgress(undefined, NOW.getTime());
  const { scriptPhase, isScriptGateActive } = progress;
  return {
    header: buildLearnPathHeaderSubtitle(progress, scriptPhase),
    jumpTarget: getActiveJumpTarget(progress, scriptPhase),
    nextAction: describeAction(progress.primaryAction),
    activeLessonId: progress.activeLessonId,
    activePhaseExamKey: progress.activePhaseExamKey,
    openPhaseExam: progress.openPhaseExam,
    currentPhaseId: progress.currentPhase?.phase.id ?? null,
    isScriptGateActive,
    counts: [
      progress.passedChaptersCount,
      progress.totalChaptersCount,
      progress.passedPhasesCount,
      progress.totalPhasesCount,
      progress.pendingChapterExamsCount,
      progress.pendingExamsCount,
    ],
    parts: buildCurriculumParts(progress).map((part) => ({
      partNumber: part.partNumber,
      labels: [part.titleNl, part.shortLabelNl, part.headerNl, buildPartMilestoneSubtitle(part)],
      phaseIds: part.phases.map((summary) => summary.phase.id),
      progressRatio: part.progressRatio,
      isUnlocked: part.isUnlocked,
      hasActiveTarget: part.hasActiveTarget,
      isCollapsed: shouldCollapsePartByDefault(part),
    })),
    phases: progress.phases.map((summary) => ({
      id: summary.phase.id,
      title: summary.phase.title,
      promise: summary.phase.promise,
      examKey: summary.phaseExamKey,
      exam: {
        passed: summary.phaseExamPassed,
        score: summary.phaseExamBestScore,
        ready: summary.isPhaseExamReady,
        early: summary.isPhaseExamEarly,
        unlocked: summary.isPhaseExamUnlocked,
        lockMessage: summary.phaseExamLockMessageNl,
      },
      isLockedOnScreen: resolvePhaseLockedForDisplay(
        summary.phase.id,
        summary.isPhaseUnlocked,
        isScriptGateActive
      ),
      chapters: summary.lessons.map((lesson) => {
        const lock = progress.chapterLocks[lesson.id];
        const words = `${lesson.learnedWords}/${lesson.totalWords}, ${lesson.masteredWords} mastered`;
        const status = `${lesson.id}: ${lesson.displayStatus}, ${words}`;
        return lock.isLocked ? `${status}, ${lock.reason}: ${lock.messageNl}` : status;
      }),
    })),
    passport: buildPassportStages(
      progress,
      scriptPhase,
      analyticsRepository.getScriptMasteryBreakdown(NOW.getTime()),
      examRepository.getAllResults()
    ).map(({ phaseSummary, ...stage }) => ({
      ...stage,
      // A pass shows its local date, which rightly differs between time zones.
      summaryMetaNl: stage.summaryMetaNl.replace(/op \d+ \S+ \d{4}/, "op <datum>"),
      phaseId: phaseSummary?.phase.id,
    })),
  };
}

/** Goes through the chapter node, so the record does not depend on how a title is looked up. */
function describeChapters() {
  return readLearningProgress(undefined, NOW.getTime())
    .phases.flatMap((summary) => summary.lessons)
    .map((lesson) => {
      const node = buildChapterNodeModel({
        lesson,
        isFirst: false,
        activeLessonId: null,
        completedStories: {},
      });
      return {
        order: lesson.orderIndex,
        id: lesson.id,
        title: node.shortTitle,
        storyId: node.anchoredStory?.id ?? null,
      };
    });
}

function expectRecorded(name: string, actual: unknown) {
  const file = path.join(FIXTURE_DIR, `${name}.json`);
  const json = `${JSON.stringify(actual, null, 2)}\n`;
  if (process.env.ZAYTO_WRITE_BASELINE === "1") fs.writeFileSync(file, json, "utf8");
  expect(JSON.parse(json)).toEqual(JSON.parse(fs.readFileSync(file, "utf8")));
}

describe("learning path baseline", () => {
  let dateNowSpy: jest.SpyInstance<number, []>;

  beforeAll(() => {
    dateNowSpy = jest.spyOn(Date, "now").mockReturnValue(NOW.getTime());
  });

  afterAll(() => {
    dateNowSpy.mockRestore();
  });

  it.each(LEARNERS)("%s sees the recorded path, the same on every run", async (preset) => {
    const runs: unknown[] = [];
    for (let run = 0; run < 2; run++) {
      const sqlDb = await openLearner(preset);
      runs.push(describeLearner());
      sqlDb.close();
    }

    expect(runs[1]).toEqual(runs[0]);
    expectRecorded(preset, runs[0]);
  });

  it("gives all 45 chapters the recorded title and story", async () => {
    const sqlDb = await openLearner("advanced_all");
    const chapters = describeChapters();
    sqlDb.close();

    expect(chapters).toHaveLength(45);
    expectRecorded("chapters", chapters);
  });
});
