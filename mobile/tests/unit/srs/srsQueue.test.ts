import { retrievability } from "../../../src/engine/fsrs5";
import {
  interleaveByGroup,
  type QueueCandidate,
  selectDueItems,
  selectEarlyPracticeItems,
} from "../../../src/engine/srsQueue";

function due(
  itemId: string,
  stability: number,
  elapsedDays: number,
  priorityTier = 2
): QueueCandidate {
  return { itemId, stability, elapsedDays, priorityTier };
}

const ids = (items: readonly QueueCandidate[]) => items.map((item) => item.itemId);

describe("selectDueItems", () => {
  test("puts the item that is forgotten fastest first within a tier", () => {
    const faded = due("faded", 15, 90);
    const fresh = due("fresh", 1, 1);
    expect(ids(selectDueItems([faded, fresh], 10))).toEqual(["fresh", "faded"]);
  });

  test("keeps core phrases ahead of faster forgotten words from a later tier", () => {
    const core = due("core", 15, 90, 1);
    const standard = due("standard", 1, 1, 2);
    expect(ids(selectDueItems([standard, core], 10))).toEqual(["core", "standard"]);
  });

  test("reserves two of ten places for the lowest recall chance, whatever the tier", () => {
    const core = Array.from({ length: 10 }, (_, i) => due(`core_${i}`, 2, 3, 1));
    const forgotten = due("forgotten", 10, 431, 2);
    const older = due("older", 10, 200, 3);
    expect(retrievability(431, 10)).toBeCloseTo(0.3, 2);
    const selected = ids(selectDueItems([...core, forgotten, older], 10));
    expect(selected).toHaveLength(10);
    expect(new Set(selected).size).toBe(10);
    expect(selected.slice(-2)).toEqual(["forgotten", "older"]);
    expect(selected.filter((id) => id.startsWith("core_"))).toHaveLength(8);
  });

  test("returns every item once when they all fit", () => {
    const items = [due("a", 1, 1), due("b", 5, 9), due("c", 30, 40)];
    expect(ids(selectDueItems(items, 3)).sort()).toEqual(["a", "b", "c"]);
    expect(selectDueItems(items, 10)).toHaveLength(3);
  });

  test("handles the smallest rounds", () => {
    const items = [due("fresh", 1, 1), due("mid", 5, 6), due("forgotten", 20, 900)];
    expect(selectDueItems(items, 0)).toEqual([]);
    expect(selectDueItems(items, -1)).toEqual([]);
    expect(ids(selectDueItems(items, 1))).toEqual(["fresh"]);
    expect(ids(selectDueItems(items, 2))).toEqual(["fresh", "forgotten"]);
  });

  test("breaks ties by item id, independent of input order", () => {
    const items = [due("c", 2, 2), due("a", 2, 2), due("b", 2, 2)];
    expect(ids(selectDueItems(items, 10))).toEqual(["a", "b", "c"]);
    expect(ids(selectDueItems([...items].reverse(), 10))).toEqual(["a", "b", "c"]);
  });

  test("orders invalid stabilities without losing items", () => {
    const items = [NaN, 0, -3, Infinity, 2].map((s, i) => due(`item_${i}`, s, 1));
    const selected = ids(selectDueItems(items, 10));
    expect([...selected].sort()).toEqual(ids(items));
    expect(ids(selectDueItems([...items].reverse(), 10))).toEqual(selected);
  });

  test("does not change its input", () => {
    const items = [due("faded", 15, 90), due("fresh", 1, 1)];
    selectDueItems(items, 1);
    expect(ids(items)).toEqual(["faded", "fresh"]);
  });
});

describe("interleaveByGroup", () => {
  const item = (id: string, ...groupKeys: string[]) => ({ id, groupKeys });
  const order = (items: readonly { id: string; groupKeys: readonly string[] }[]) =>
    interleaveByGroup(items, (entry) => entry.groupKeys).map((entry) => entry.id);

  test("alternates two lessons", () => {
    expect(order([item("a1", "A"), item("a2", "A"), item("b1", "B"), item("b2", "B")])).toEqual([
      "a1",
      "b1",
      "a2",
      "b2",
    ]);
  });

  test("keeps the given order when nothing can be mixed", () => {
    expect(order([item("a1", "A"), item("a2", "A"), item("a3", "A")])).toEqual(["a1", "a2", "a3"]);
    expect(order([item("x"), item("y"), item("z")])).toEqual(["x", "y", "z"]);
    expect(order([])).toEqual([]);
  });

  test("moves a related item forward when waiting would leave a pair at the end", () => {
    expect(order([item("x"), item("beth", "2"), item("beth_soft", "2")])).toEqual([
      "beth",
      "x",
      "beth_soft",
    ]);
  });

  test("separates on any shared key and returns the same items", () => {
    const items = [
      item("a", "lesson:1", "root:k"),
      item("b", "lesson:2", "root:k"),
      item("c", "lesson:3"),
      item("d", "lesson:1"),
    ];
    const result = order(items);
    expect(Math.abs(result.indexOf("a") - result.indexOf("b"))).toBeGreaterThan(1);
    expect(Math.abs(result.indexOf("a") - result.indexOf("d"))).toBeGreaterThan(1);
    expect([...result].sort()).toEqual(["a", "b", "c", "d"]);
  });

  test("spreads what it can when one lesson dominates", () => {
    const result = order([
      item("a1", "A"),
      item("a2", "A"),
      item("a3", "A"),
      item("a4", "A"),
      item("b1", "B"),
    ]);
    expect(result).toHaveLength(5);
    expect(result.slice(0, 3)).toEqual(["a1", "b1", "a2"]);
  });
});

describe("selectEarlyPracticeItems", () => {
  const early = (item: QueueCandidate, isAnsweredToday = false) => ({ ...item, isAnsweredToday });

  test("puts the lowest recall chance first, whatever the tier", () => {
    const strong = early(due("strong", 50, 2, 1));
    const weak = early(due("weak", 5, 4, 3));
    const middle = early(due("middle", 20, 4, 2));
    expect(ids(selectEarlyPracticeItems([strong, weak, middle], 2))).toEqual(["weak", "middle"]);
  });

  test("uses the tier and then the id on equal recall", () => {
    const items = [due("c", 5, 1, 2), due("b", 5, 1, 1), due("a", 5, 1, 2)].map((i) => early(i));
    expect(ids(selectEarlyPracticeItems(items, 3))).toEqual(["b", "a", "c"]);
  });

  test("uses words answered today only to fill places that are left", () => {
    const today = early(due("today", 1, 0.5), true);
    const rested = [early(due("r1", 90, 1)), early(due("r2", 80, 1))];
    expect(ids(selectEarlyPracticeItems([today, ...rested], 2))).toEqual(["r2", "r1"]);
    expect(ids(selectEarlyPracticeItems([today, ...rested], 3))).toEqual(["r2", "r1", "today"]);
    expect(ids(selectEarlyPracticeItems([today], 10))).toEqual(["today"]);
  });

  test("copes with an unusable stability and an empty round", () => {
    const broken = early(due("broken", NaN, 1));
    expect(ids(selectEarlyPracticeItems([early(due("ok", 5, 1)), broken], 2))).toEqual([
      "broken",
      "ok",
    ]);
    expect(selectEarlyPracticeItems([broken], 0)).toEqual([]);
  });
});
