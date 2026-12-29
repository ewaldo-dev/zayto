import React from "react";
import { fireEvent, render } from "@testing-library/react-native";
import { SpeakingQueueBanner } from "../../../src/components/exercises/SpeakingQueueBanner";
import { SpeakingSummary } from "../../../src/core/db/repositories";
import { triggerSelectionHaptic } from "../../../src/core/utils/hapticsUtils";

jest.mock("lucide-react-native", () => ({
  ChevronRight: () => null,
  Mic: () => null,
}));

jest.mock("../../../src/core/utils/hapticsUtils", () => ({
  triggerSelectionHaptic: jest.fn(),
}));

function makeSummary(overrides: Partial<SpeakingSummary> = {}): SpeakingSummary {
  return {
    totalCount: 10,
    spokenCount: 5,
    confidentCount: 5,
    unspokenIds: [],
    deferredIds: [],
    pinnedIds: [],
    needsPracticeCount: 0,
    ...overrides,
  };
}

describe("SpeakingQueueBanner", () => {
  test("renders nothing when queue is empty and unspoken fallback is disabled", async () => {
    const { toJSON } = await render(
      <SpeakingQueueBanner
        summary={makeSummary({ unspokenIds: ["a", "b"] })}
        unitLabelNl="woorden"
        showWhenOnlyUnspoken={false}
        onStartCatchUp={jest.fn()}
      />
    );
    expect(toJSON()).toBeNull();
  });

  test("renders deferred variant with singular/plural grammar and fires onStartCatchUp", async () => {
    const onStartCatchUp = jest.fn();
    const { getByRole, getByText, rerender } = await render(
      <SpeakingQueueBanner
        summary={makeSummary({ deferredIds: ["w1"] })}
        unitLabelNl="woorden"
        onStartCatchUp={onStartCatchUp}
      />
    );

    expect(getByText("Uitspraak oefenen")).toBeTruthy();
    expect(getByText("1 woord klaar (korte ronde)")).toBeTruthy();
    await fireEvent.press(getByRole("button"));
    expect(onStartCatchUp).toHaveBeenCalledTimes(1);
    expect(triggerSelectionHaptic).toHaveBeenCalledTimes(1);
    expect(getByText("Uitspraak oefenen").props.numberOfLines).toBeUndefined();

    await rerender(
      <SpeakingQueueBanner
        summary={makeSummary({ deferredIds: ["w1", "w2", "w3", "w4", "w5"] })}
        unitLabelNl="woorden"
        onStartCatchUp={onStartCatchUp}
      />
    );
    expect(getByText("5 woorden klaar (korte ronde)")).toBeTruthy();
  });

  test("renders pinned, needsPractice, and unspoken fallback variants accurately", async () => {
    const { getByText, rerender } = await render(
      <SpeakingQueueBanner
        summary={makeSummary({ pinnedIds: ["k1"] })}
        unitLabelNl="klanken"
        onStartCatchUp={jest.fn()}
      />
    );
    expect(getByText("Uitspraak oefenen")).toBeTruthy();
    expect(getByText("1 gepinde klank (korte ronde)")).toBeTruthy();

    await rerender(
      <SpeakingQueueBanner
        summary={makeSummary({ needsPracticeCount: 3 })}
        unitLabelNl="woorden"
        onStartCatchUp={jest.fn()}
      />
    );
    expect(getByText("Uitspraak herhalen")).toBeTruthy();
    expect(getByText("3 woorden (korte ronde)")).toBeTruthy();

    await rerender(
      <SpeakingQueueBanner
        summary={makeSummary({ unspokenIds: ["w1", "w2"], spokenCount: 4, totalCount: 6 })}
        unitLabelNl="woorden"
        onStartCatchUp={jest.fn()}
      />
    );
    expect(getByText("Hardop oefenen")).toBeTruthy();
    expect(getByText("2 woorden over (4/6 gesproken)")).toBeTruthy();
  });
});
