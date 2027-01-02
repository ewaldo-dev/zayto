import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
import { LEARNING_PATH } from "../../../src/engine/learningPathDefinition";
import {
  getLearningPath,
  setRenewedChaptersAvailable,
} from "../../../src/engine/learningPathMeta";
import {
  FIRST_RENEWED_CHAPTER_ID,
  RENEWED_LEARNING_PATH,
} from "../../../src/engine/renewedLearningPath";
import { STORY_CONTENTS } from "../../../src/features/chapter-story/model/chapterStoryCurriculum";

const SRC = path.resolve(__dirname, "../../../src");
const contentFile = path.resolve(__dirname, "../../../../scraper/data/learning_path.json");
const chapters: { id: string; order_index: number; course_part: number; location_theme: string }[] =
  JSON.parse(fs.readFileSync(contentFile, "utf8")).chapters;

afterEach(() => setRenewedChaptersAvailable(false));

describe("the path of 57 chapters", () => {
  const { phases, parts, storyPlacements, scriptSchedule, previousPath } = RENEWED_LEARNING_PATH;

  test("has 14 phases that follow on each other, in 5 parts", () => {
    expect(phases.map((phase) => phase.id)).toEqual(Array.from({ length: 14 }, (_, i) => 101 + i));
    phases.forEach((phase, index) => {
      expect(phase.minOrder).toBe(index === 0 ? 1 : phases[index - 1].maxOrder + 1);
    });
    expect(phases[13].maxOrder).toBe(57);
    expect(parts.flatMap((part) => part.phaseIds)).toEqual(phases.map((phase) => phase.id));
    expect(parts).toHaveLength(5);
  });

  test("agrees with the chapters in the content", () => {
    expect(chapters[0].id).toBe(FIRST_RENEWED_CHAPTER_ID);
    for (const chapter of chapters) {
      const phase = phases.find(
        ({ minOrder, maxOrder }) =>
          chapter.order_index >= minOrder && chapter.order_index <= maxOrder
      )!;
      const part = parts.find(({ phaseIds }) => phaseIds.includes(phase.id))!;
      expect([chapter.course_part, chapter.location_theme]).toEqual([part.partNumber, phase.title]);
    }
  });

  test("gives the letters 17 rounds in the first 10 chapters", () => {
    expect(scriptSchedule?.roundsPerChapter.reduce((sum, count) => sum + count, 0)).toBe(17);
    expect(scriptSchedule?.examAfterOrder).toBe(10);
  });

  test("gives every course story a place, in the agreed order", () => {
    const orderById = new Map(chapters.map((chapter) => [chapter.id, chapter.order_index]));
    expect(Object.keys(storyPlacements).sort()).toEqual(STORY_CONTENTS.map((s) => s.id).sort());
    expect(Object.values(storyPlacements).map((id) => orderById.get(id))).toEqual([
      19, 22, 29, 33, 34, 35, 36, 38, 40, 42, 45, 48,
    ]);
  });

  test("keeps its exam keys apart from those of the previous path", () => {
    const previousIds = new Set(previousPath!.phases.map((phase) => phase.id));
    expect(phases.some((phase) => previousIds.has(phase.id))).toBe(false);
  });
});

describe("choosing the path", () => {
  test("follows the chapters in the database", () => {
    expect(getLearningPath()).toBe(LEARNING_PATH);
    setRenewedChaptersAvailable(true);
    expect(getLearningPath()).toBe(RENEWED_LEARNING_PATH);
  });

  /** A call outside every function runs while the module loads, before the path is chosen. */
  function callsWhileLoading(file: string): string[] {
    const text = fs.readFileSync(file, "utf8");
    if (!text.includes("getLearningPath(")) return [];
    const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
    const found: string[] = [];
    const visit = (node: ts.Node): void => {
      if (ts.isFunctionLike(node)) return;
      if (ts.isCallExpression(node) && node.expression.getText() === "getLearningPath") {
        found.push(path.relative(SRC, file));
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
    return found;
  }

  test("no module reads the path while it loads", () => {
    const files = fs
      .readdirSync(SRC, { recursive: true, encoding: "utf8" })
      .filter((file) => /\.tsx?$/.test(file));
    expect(files.length).toBeGreaterThan(500);
    expect(files.flatMap((file) => callsWhileLoading(path.join(SRC, file)))).toEqual([]);
  });
});
