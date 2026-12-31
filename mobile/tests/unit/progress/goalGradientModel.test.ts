import {
  computeOnboardingProgressPct,
  computeStoryProgressPct,
  computeUniqueStepProgressPct,
  computeVisibleProgressPct,
  formatChapterRoundMetaNl,
  formatDailyGoalProgressNl,
  formatMilestoneProximityNl,
  MIN_VISIBLE_PROGRESS_PCT,
  nextVocabMilestone,
  normalizeSegmentedBarPcts,
} from "../../../src/core/progress/goalGradientModel";

describe("goalGradientModel", () => {
  describe("computeVisibleProgressPct", () => {
    it("keeps unstarted and invalid values strictly at 0", () => {
      expect(computeVisibleProgressPct(0, 10)).toBe(0);
      expect(computeVisibleProgressPct(-5, 10)).toBe(0);
      expect(computeVisibleProgressPct(5, 0)).toBe(0);
      expect(computeVisibleProgressPct(5, -2)).toBe(0);
      expect(computeVisibleProgressPct(Number.NaN, 10)).toBe(0);
      expect(computeVisibleProgressPct(2, Number.NaN)).toBe(0);
    });

    it("applies minimum visible floor for non-zero progress and clamps at 100", () => {
      expect(computeVisibleProgressPct(1, 100)).toBe(MIN_VISIBLE_PROGRESS_PCT);
      expect(computeVisibleProgressPct(1, 1000)).toBe(MIN_VISIBLE_PROGRESS_PCT);
      expect(computeVisibleProgressPct(50, 100)).toBe(50);
      expect(computeVisibleProgressPct(150, 100)).toBe(100);
    });
  });

  describe("computeUniqueStepProgressPct & retry monotonicity", () => {
    it("starts at minStartedPct on Q1 and never regresses when retries are appended", () => {
      const initialTotal = 10;
      const pctStart = computeUniqueStepProgressPct(0, initialTotal);
      expect(pctStart).toBe(MIN_VISIBLE_PROGRESS_PCT);

      // Simulate completing 7 unique items, then failing item 8 (queue grows to 11, unique stays 7)
      const beforeWrong = computeUniqueStepProgressPct(7, initialTotal);
      const afterWrongRetryQueued = computeUniqueStepProgressPct(7, initialTotal);
      const afterCompletingItem9 = computeUniqueStepProgressPct(8, initialTotal);
      const afterFinishingAll = computeUniqueStepProgressPct(10, initialTotal);

      expect(beforeWrong).toBe(70);
      expect(afterWrongRetryQueued).toBe(70);
      expect(afterWrongRetryQueued).toBeGreaterThanOrEqual(beforeWrong);
      expect(afterCompletingItem9).toBe(80);
      expect(afterFinishingAll).toBe(100);
    });

    it("handles zero, negative, and NaN inputs safely and caps incomplete progress at 99%", () => {
      expect(computeUniqueStepProgressPct(0, 0)).toBe(0);
      expect(computeUniqueStepProgressPct(2, -3)).toBe(0);
      expect(computeUniqueStepProgressPct(Number.NaN, 10)).toBe(MIN_VISIBLE_PROGRESS_PCT);
      expect(computeUniqueStepProgressPct(199, 200)).toBe(99);
      expect(computeVisibleProgressPct(199, 200)).toBe(99);
    });
  });

  describe("computeOnboardingProgressPct", () => {
    it("maps 4 steps to 25 / 50 / 75 / 90 and never hits 100 before final tap", () => {
      expect(computeOnboardingProgressPct(0, 4)).toBe(25);
      expect(computeOnboardingProgressPct(1, 4)).toBe(50);
      expect(computeOnboardingProgressPct(2, 4)).toBe(75);
      expect(computeOnboardingProgressPct(3, 4)).toBe(90);
    });

    it("maps 3 web steps to 33 / 67 / 90 and single step to 90", () => {
      expect(computeOnboardingProgressPct(0, 3)).toBe(33);
      expect(computeOnboardingProgressPct(1, 3)).toBe(67);
      expect(computeOnboardingProgressPct(2, 3)).toBe(90);
      expect(computeOnboardingProgressPct(0, 1)).toBe(90);
    });
  });

  describe("computeStoryProgressPct", () => {
    it("interpolates comprehension questions smoothly from 67% to 100%", () => {
      expect(computeStoryProgressPct("intro", 0, 2, false)).toBe(33);
      expect(computeStoryProgressPct("read", 0, 2, false)).toBe(67);
      expect(computeStoryProgressPct("questions", 0, 2, false)).toBe(67);
      expect(computeStoryProgressPct("questions", 0, 2, true)).toBe(84);
      expect(computeStoryProgressPct("questions", 1, 2, false)).toBe(84);
      expect(computeStoryProgressPct("questions", 1, 2, true)).toBe(100);
      expect(computeStoryProgressPct("complete", 1, 2, true)).toBe(100);
    });
  });

  describe("formatDailyGoalProgressNl", () => {
    it("omits hintNl below 50% (Small-Area Hypothesis)", () => {
      const zero = formatDailyGoalProgressNl(0, 100);
      expect(zero.pct).toBe(0);
      expect(zero.metaNl).toBe("0 / 100 XP");
      expect(zero.hintNl).toBeUndefined();
      expect(zero.inlineStatusNl).toBe("Vandaag: 0/100 XP");
      expect(zero.compactInlineNl).toBe("Dagdoel: 0 / 100 XP");
      expect(zero.compactValueNl).toBe("0/100 XP");

      const early = formatDailyGoalProgressNl(49, 100);
      expect(early.pct).toBe(49);
      expect(early.reached).toBe(false);
      expect(early.hintNl).toBeUndefined();
      expect(early.inlineStatusNl).toBe("Vandaag: 49/100 XP");
      expect(early.compactInlineNl).toBe("Dagdoel: 49 / 100 XP");
      expect(early.compactValueNl).toBe("49/100 XP");
    });

    it("switches to remaining distance at 50% and above", () => {
      const half = formatDailyGoalProgressNl(50, 100);
      expect(half.hintNl).toBe("Nog 50 XP tot je dagdoel");
      expect(half.inlineStatusNl).toBe("Vandaag: 50/100 XP (nog 50 XP)");
      expect(half.compactInlineNl).toBe("Dagdoel: 50 / 100 XP (nog 50 XP)");
      expect(half.compactValueNl).toBe("Nog 50 XP");

      const near = formatDailyGoalProgressNl(75, 100);
      expect(near.hintNl).toBe("Nog 25 XP tot je dagdoel");
      expect(near.inlineStatusNl).toBe("Vandaag: 75/100 XP (nog 25 XP)");
      expect(near.compactValueNl).toBe("Nog 25 XP");
    });

    it("shows honest earned XP above daily goal while clamping bar to 100%", () => {
      const over = formatDailyGoalProgressNl(140, 100);
      expect(over.reached).toBe(true);
      expect(over.pct).toBe(100);
      expect(over.metaNl).toBe("140 / 100 XP");
      expect(over.hintNl).toBe("Dagdoel behaald");
      expect(over.inlineStatusNl).toBe("Vandaag: 140/100 XP (doel behaald)");
      expect(over.compactInlineNl).toBe("Dagdoel: 140 / 100 XP (behaald)");
      expect(over.compactValueNl).toBe("140 XP");
    });

    it("guards dailyGoalXp <= 0, NaN, and negative values safely", () => {
      expect(formatDailyGoalProgressNl(30, 0)).toEqual({
        todayXp: 30,
        dailyGoalXp: 0,
        reached: false,
        pct: 0,
        metaNl: "30 XP",
        hintNl: undefined,
        inlineStatusNl: "Vandaag: 30 XP",
        compactInlineNl: "Dagdoel: 30 XP",
        compactValueNl: "30 XP",
      });

      const negative = formatDailyGoalProgressNl(-10, -50);
      expect(negative.todayXp).toBe(0);
      expect(negative.dailyGoalXp).toBe(0);
      expect(negative.pct).toBe(0);

      const nanCase = formatDailyGoalProgressNl(Number.NaN, Number.NaN);
      expect(nanCase.todayXp).toBe(0);
      expect(nanCase.pct).toBe(0);
    });
  });

  describe("formatMilestoneProximityNl", () => {
    it("returns undefined below 50%, remaining copy at >= 50%, and ready copy at 100%", () => {
      expect(formatMilestoneProximityNl(2, 6, "les", "lessen", "Fasetoets 1")).toBeUndefined();
      expect(formatMilestoneProximityNl(3, 6, "les", "lessen", "Fasetoets 1")).toBe(
        "Nog 3 lessen tot Fasetoets 1"
      );
      expect(formatMilestoneProximityNl(5, 6, "les", "lessen", "Fasetoets 1")).toBe(
        "Nog 1 les tot Fasetoets 1"
      );
      expect(formatMilestoneProximityNl(6, 6, "les", "lessen", "Fasetoets 1")).toBe(
        "Klaar voor Fasetoets 1"
      );
    });
  });

  describe("formatChapterRoundMetaNl", () => {
    it("handles before_round including single-round chapters", () => {
      expect(formatChapterRoundMetaNl(1, 1, "before_round")).toBe("Laatste ronde voor de toets");
      expect(formatChapterRoundMetaNl(1, 3, "before_round")).toBe("Ronde 1 van 3");
      expect(formatChapterRoundMetaNl(2, 3, "before_round")).toBe("Ronde 2 van 3");
      expect(formatChapterRoundMetaNl(3, 3, "before_round")).toBe("Laatste ronde voor de toets");
    });

    it("handles after_round for 2+, 1, and 0 remaining rounds", () => {
      expect(formatChapterRoundMetaNl(1, 4, "after_round")).toBe("Ronde 1 van 4 afgerond");
      expect(formatChapterRoundMetaNl(2, 4, "after_round")).toBe("Ronde 2 van 4 afgerond");
      expect(formatChapterRoundMetaNl(3, 4, "after_round")).toBe(
        "Nog 1 ronde tot de hoofdstuktoets"
      );
      expect(formatChapterRoundMetaNl(4, 4, "after_round")).toBe("Klaar voor de hoofdstuktoets");
    });
  });

  describe("nextVocabMilestone", () => {
    it.each([
      [0, 1833, 25],
      [24, 1833, 25],
      [25, 1833, 50],
      [59, 1833, 100],
      [1499, 1833, 1500],
      [1500, 1833, 1833],
      [0, 10, 10],
      [NaN, 1833, 25],
      [1833, 1833, null],
      [2000, 1833, null],
      [0, 0, null],
    ])("goes from %p learned of %p to %p", (learned, total, expected) => {
      expect(nextVocabMilestone(learned, total)).toBe(expected);
    });
  });

  describe("normalizeSegmentedBarPcts", () => {
    it("lifts tiny non-zero segments while keeping sum <= 100%", () => {
      const beginner = normalizeSegmentedBarPcts([0, 0.5], 3);
      expect(beginner).toEqual([0, 3]);

      const highCompletion = normalizeSegmentedBarPcts([99.5, 0.5], 3);
      expect(highCompletion[1]).toBe(3);
      expect(highCompletion[0]).toBeCloseTo(97, 5);
      expect(highCompletion[0] + highCompletion[1]).toBeLessThanOrEqual(100);
    });

    it("keeps all-zero segments at zero", () => {
      expect(normalizeSegmentedBarPcts([0, 0], 3)).toEqual([0, 0]);
    });
  });
});
