import {
  drawBranch,
  OLD_BRANCH_LEAVES,
  resolveBranchGrowth,
  resolveBranchHeadroom,
} from "../../../src/components/suryoye-ui/display/oliveBranchModel";

describe("resolveBranchGrowth", () => {
  test.each([
    [1, 1, 0],
    [4, 4, 0],
    [5, 5, 1],
    [14, 14, 2],
    [15, 14, 3],
    [25, 14, 5],
    [365, 14, 5],
  ])("day %i has %i leaves and %i olives", (days, leaves, olives) => {
    expect(resolveBranchGrowth(days)).toEqual({ leaves, olives });
  });

  test("never loses a leaf or an olive as the streak grows", () => {
    let last = resolveBranchGrowth(1);
    for (let days = 2; days <= 1000; days += 1) {
      const next = resolveBranchGrowth(days);
      expect(next.leaves).toBeGreaterThanOrEqual(last.leaves);
      expect(next.olives).toBeGreaterThanOrEqual(last.olives);
      last = next;
    }
  });

  test("the older branch after a break is never bare", () => {
    expect(OLD_BRANCH_LEAVES).toBe(3);
  });
});

describe("the drawing of the branch", () => {
  test("only a young branch leaves room above it, which the scene gives back", () => {
    expect([1, 5, 7].map(resolveBranchHeadroom)).toEqual([24, 24, 24]);
    expect([8, 14, 365].map(resolveBranchHeadroom)).toEqual([0, 0, 0]);
    for (const days of [1, 5, 7]) {
      const tops = drawBranch(days).leaves.map(
        ({ y, angle, length }) => y + Math.min(0, Math.sin((angle * Math.PI) / 180) * length)
      );
      expect(Math.min(...tops, Infinity)).toBeGreaterThan(24);
    }
  });

  test("the olives of a full branch hang apart", () => {
    const { olives } = drawBranch(365);
    for (const [index, a] of olives.entries()) {
      for (const b of olives.slice(index + 1)) {
        // Each is about 20 wide and 25 high.
        expect(Math.hypot((a.x - b.x) / 20, (a.y - b.y) / 25)).toBeGreaterThanOrEqual(1);
      }
    }
  });
});
