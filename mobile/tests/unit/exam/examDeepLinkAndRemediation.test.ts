import { redirectSystemPath } from "../../../src/app/+native-intent";
import {
  checkExamAccess,
  doesLessonMatchExamKey,
  parseStrictExamKey,
} from "../../../src/features/exam/examAccessGuard";
import { LearningProgressSnapshot } from "../../../src/engine/learningProgress";

describe("Exam deep-link filter and access guards", () => {
  describe("redirectSystemPath (+native-intent)", () => {
    it("blocks external deep links to exam routes", () => {
      expect(redirectSystemPath({ path: "/exam/phase_1", initial: true })).toBe("/(tabs)/learn");
      expect(redirectSystemPath({ path: "/exam/chapter_lesson_1", initial: false })).toBe(
        "/(tabs)/learn"
      );
      expect(redirectSystemPath({ path: "/exam", initial: true })).toBe("/(tabs)/learn");
      expect(redirectSystemPath({ path: "/alphabet/exam", initial: true })).toBe("/(tabs)/learn");
      expect(redirectSystemPath({ path: "/alphabet/exam?mode=phase", initial: true })).toBe(
        "/(tabs)/learn"
      );
      expect(redirectSystemPath({ path: "/alphabet/exam?mode=placement", initial: false })).toBe(
        "/(tabs)/learn"
      );
    });

    it("blocks external deep links to remediation lesson routes", () => {
      expect(
        redirectSystemPath({
          path: "/lesson/lesson_1?mode=remediation&examKey=chapter_lesson_1",
          initial: true,
        })
      ).toBe("/(tabs)/learn");
      expect(redirectSystemPath({ path: "/lesson/lesson_1?examKey=phase_1", initial: false })).toBe(
        "/(tabs)/learn"
      );
      expect(
        redirectSystemPath({
          path: "/alphabet/lesson/script_01_letters_a?mode=remediation&examKey=phase_script",
          initial: true,
        })
      ).toBe("/(tabs)/learn");
      expect(
        redirectSystemPath({
          path: "/alphabet/lesson/script_01_letters_a?examKey=phase_script",
          initial: false,
        })
      ).toBe("/(tabs)/learn");
    });

    it("allows safe read-only and normal tab routes", () => {
      expect(redirectSystemPath({ path: "/(tabs)/dictionary", initial: true })).toBe(
        "/(tabs)/dictionary"
      );
      expect(redirectSystemPath({ path: "/reading/reading_1", initial: false })).toBe(
        "/reading/reading_1"
      );
      expect(
        redirectSystemPath({ path: "/alphabet/lesson/script_01_letters_a", initial: false })
      ).toBe("/alphabet/lesson/script_01_letters_a");
    });
  });

  describe("parseStrictExamKey", () => {
    it("accepts strict chapter and all configured phase keys dynamically", () => {
      expect(parseStrictExamKey("chapter_lesson_1")).toEqual({
        examType: "chapter",
        targetId: "lesson_1",
      });
      for (let phaseId = 1; phaseId <= 9; phaseId++) {
        expect(parseStrictExamKey(`phase_${phaseId}`)).toEqual({
          examType: "phase",
          targetId: String(phaseId),
        });
      }
    });

    it("rejects malformed, out-of-range, script, or path-injecting keys", () => {
      expect(parseStrictExamKey("phase_0")).toBeNull();
      expect(parseStrictExamKey("phase_script")).toBeNull();
      expect(parseStrictExamKey("phase_99")).toBeNull();
      expect(parseStrictExamKey("phase_abc")).toBeNull();
      expect(parseStrictExamKey("chapter_../etc")).toBeNull();
      expect(parseStrictExamKey("chapter_a?b=c")).toBeNull();
      expect(parseStrictExamKey("")).toBeNull();
    });
  });

  describe("checkExamAccess", () => {
    const mockSnapshot = {
      chapterLocks: {
        lesson_1: { isLocked: false, reason: null, messageNl: null },
        lesson_2: {
          isLocked: true,
          reason: "previous_chapter_incomplete",
          messageNl: "Vergrendeld",
        },
      },
      phases: [
        {
          phase: { id: 1, minOrder: 1, maxOrder: 4 },
          isPhaseExamUnlocked: false,
          phaseExamLockMessageNl: "Rond eerst alle hoofdstukken van Fase 1 af.",
        },
        {
          phase: { id: 2, minOrder: 5, maxOrder: 8 },
          isPhaseExamUnlocked: true,
          phaseExamLockMessageNl: null,
        },
      ],
    } as unknown as LearningProgressSnapshot;

    it("denies locked chapters and locked phase exams", () => {
      expect(
        checkExamAccess({ examType: "chapter", targetId: "lesson_2" }, mockSnapshot).allowed
      ).toBe(false);
      expect(checkExamAccess({ examType: "phase", targetId: "1" }, mockSnapshot).allowed).toBe(
        false
      );
    });

    it("allows unlocked chapters and unlocked phase exams", () => {
      expect(
        checkExamAccess({ examType: "chapter", targetId: "lesson_1" }, mockSnapshot).allowed
      ).toBe(true);
      expect(checkExamAccess({ examType: "phase", targetId: "2" }, mockSnapshot).allowed).toBe(
        true
      );
    });
  });

  describe("doesLessonMatchExamKey", () => {
    const lessons = [
      { id: "lesson_1", orderIndex: 1 },
      { id: "lesson_5", orderIndex: 5 },
    ];

    it("matches only the exact chapter or a lesson inside the phase range", () => {
      expect(doesLessonMatchExamKey("lesson_1", "chapter_lesson_1", lessons)).toBe(true);
      expect(doesLessonMatchExamKey("lesson_5", "chapter_lesson_1", lessons)).toBe(false);
      expect(doesLessonMatchExamKey("lesson_1", "phase_1", lessons)).toBe(true);
      expect(doesLessonMatchExamKey("lesson_5", "phase_1", lessons)).toBe(false);
      expect(doesLessonMatchExamKey("lesson_5", "phase_2", lessons)).toBe(true);
    });
  });
});
