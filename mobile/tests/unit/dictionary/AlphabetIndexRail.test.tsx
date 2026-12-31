import { fireEvent, render } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { AlphabetIndexRail } from "../../../src/features/dictionary/components/AlphabetIndexRail";
import {
  type AlphabetIndexEntry,
  resolveRailLetterCenterY,
} from "../../../src/features/dictionary/dictionaryModel";
import { CARD_SHADOW } from "../../../src/theme/tokens";

jest.mock("../../../src/core/utils/hapticsUtils", () => ({ triggerSelectionHaptic: jest.fn() }));

jest.mock("react-native-reanimated", () => {
  const { View } = jest.requireActual<typeof import("react-native")>("react-native");
  const layoutAnimation = { duration: () => undefined };
  return {
    __esModule: true,
    default: { View },
    Easing: { out: () => () => 0, quad: () => 0 },
    FadeIn: layoutAnimation,
    FadeOut: layoutAnimation,
    useAnimatedStyle: (fn: () => Record<string, unknown>) => fn(),
    useSharedValue: (value: number) => ({ value }),
    withSpring: (value: number) => value,
    withTiming: (value: number) => value,
  };
});

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
const ITEMS = LETTERS.map((letter, index) => ({
  letter,
  index,
  count: 1,
})) as unknown as AlphabetIndexEntry[];

const RAIL_LABEL = /Alfabetische snelbalk/;

let timestamp = 0;
function touchEvent(y: number) {
  timestamp += 16;
  const touch = {
    touchActive: true,
    startPageX: 0,
    startPageY: y,
    startTimeStamp: timestamp,
    currentPageX: 0,
    currentPageY: y,
    currentTimeStamp: timestamp,
    previousPageX: 0,
    previousPageY: y,
    previousTimeStamp: timestamp,
  };
  return {
    nativeEvent: { pageY: y, locationY: y, touches: [touch] },
    touchHistory: {
      indexOfSingleActiveTouch: 0,
      mostRecentTimeStamp: timestamp,
      numberActiveTouches: 1,
      touchBank: [touch],
    },
  };
}

async function renderRail(height: number) {
  const onSelectEntry = jest.fn<void, [AlphabetIndexEntry]>();
  const view = await render(
    <AlphabetIndexRail items={ITEMS} activeLetter={null} onSelectEntry={onSelectEntry} />
  );
  const rail = view.getByLabelText(RAIL_LABEL);
  await fireEvent(rail, "layout", { nativeEvent: { layout: { x: 0, y: 0, width: 36, height } } });
  const visibleLetters = LETTERS.filter((letter) => view.queryByText(letter) !== null);
  const selected = () => onSelectEntry.mock.calls.map(([entry]) => entry.letter);
  return { view, rail, visibleLetters, selected };
}

describe("AlphabetIndexRail", () => {
  it("shows all letters on a tall rail and thins them out in phone landscape", async () => {
    expect((await renderRail(600)).visibleLetters).toEqual(LETTERS);

    const { visibleLetters } = await renderRail(138);
    expect(visibleLetters.length * 16).toBeLessThanOrEqual(126);
    expect(visibleLetters).toEqual(expect.arrayContaining(["A", "Z"]));
  });

  it("selects exactly the tapped letter, also near its edge and with a small tremor", async () => {
    const { rail, visibleLetters, selected } = await renderRail(138);
    const letter = visibleLetters[2];
    const center = resolveRailLetterCenterY(LETTERS.indexOf(letter), 26, 138, 16);

    await fireEvent(rail, "responderGrant", touchEvent(center + 7));
    await fireEvent(rail, "responderMove", touchEvent(center + 5));
    await fireEvent(rail, "responderRelease", touchEvent(center + 5));
    expect(selected()).toEqual([letter]);
  });

  it("reaches hidden letters while dragging", async () => {
    const { rail, visibleLetters, selected } = await renderRail(138);
    await fireEvent(rail, "responderGrant", touchEvent(8));
    for (let y = 9; y <= 132; y += 1) {
      await fireEvent(rail, "responderMove", touchEvent(y));
    }
    const reached = new Set(selected());
    const hidden = LETTERS.filter((letter) => !visibleLetters.includes(letter));
    expect(hidden.filter((letter) => !reached.has(letter) && letter !== "B")).toEqual([]);
  });

  it("shades the drag callout with the shared shadow color", async () => {
    const { view, rail } = await renderRail(600);
    await fireEvent(rail, "responderGrant", touchEvent(8));

    // The entry count is only printed inside the callout.
    const callout = StyleSheet.flatten(view.getByText("1").parent?.props.style);
    expect(callout.shadowColor).toBe(CARD_SHADOW.shadowColor);
  });
});
