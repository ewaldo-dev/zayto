import React from "react";
import { Text } from "react-native";
import { act, fireEvent, render } from "@testing-library/react-native";
import { SpeakingStudioCard } from "../../../src/components/exercises/SpeakingStudioCard";
import { SpeakingStudioDrawer } from "../../../src/components/exercises/SpeakingStudioDrawer";
import { speakingProgressRepository } from "../../../src/core/db/repositories";

interface RecorderProps {
  prompt: { id: string };
  autoPlayNative: boolean;
  showSlowOption: boolean;
  showPrePermissionCard: boolean;
  kinestheticCheckNl: string | null;
  doneLabelNl: string;
  needsPracticeLabelNl: string;
  onNeedsPractice?: () => void;
  onComplete: () => void;
}

const mockRecorderProps: { current: RecorderProps | null } = { current: null };

jest.mock("../../../src/core/db/repositories", () => ({
  speakingProgressRepository: {
    getItemState: jest.fn(),
    togglePinned: jest.fn(),
    recordOutcome: jest.fn(),
  },
}));
jest.mock("../../../src/core/utils/hapticsUtils", () => ({ triggerSelectionHaptic: jest.fn() }));
jest.mock("../../../src/components/exercises/ShadowRecorderControl", () => {
  const ReactActual = jest.requireActual("react");
  const { Text: RNText } = jest.requireActual("react-native");
  return {
    ShadowRecorderControl: (props: RecorderProps) => {
      mockRecorderProps.current = props;
      return ReactActual.createElement(
        RNText,
        { testID: "recorder", onPress: props.onComplete },
        props.doneLabelNl
      );
    },
  };
});

const PROMPT = { id: "studio_1", audioUrl: "https://example.com/a.mp3", minRecordMs: 160 };

/** Rendered strings in reading order. */
function readTexts(node: unknown): string[] {
  if (typeof node === "string") return [node];
  if (Array.isArray(node)) return node.flatMap(readTexts);
  if (typeof node !== "object" || node === null) return [];
  return readTexts((node as { children: unknown }).children);
}

beforeEach(() => {
  jest.clearAllMocks();
  mockRecorderProps.current = null;
});

describe("SpeakingStudioDrawer", () => {
  test("C5: shows label, contrast tip and recorder in order, closing with Klaar", async () => {
    const onComplete = jest.fn();
    const { getByTestId, toJSON } = await render(
      <SpeakingStudioDrawer
        prompt={PROMPT}
        promptLabelNl={'Spreek "Beth" na'}
        contrastTipNl="Let op de b."
        kinestheticCheckNl="Voel je lippen."
        onComplete={onComplete}
      />
    );
    expect(readTexts(toJSON())).toEqual(['Spreek "Beth" na', "Let op de b.", "Klaar"]);
    expect(mockRecorderProps.current).toMatchObject({
      prompt: PROMPT,
      autoPlayNative: false,
      showSlowOption: true,
      showPrePermissionCard: true,
      kinestheticCheckNl: "Voel je lippen.",
      onNeedsPractice: undefined,
    });
    await fireEvent.press(getByTestId("recorder"));
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  test("C5: offers Zeker and Bewaar when the learner judges the attempt", async () => {
    const onNeedsPractice = jest.fn();
    await render(
      <SpeakingStudioDrawer
        prompt={PROMPT}
        promptLabelNl="Label"
        onComplete={jest.fn()}
        onNeedsPractice={onNeedsPractice}
      />
    );
    expect(mockRecorderProps.current).toMatchObject({
      doneLabelNl: "Zeker",
      needsPracticeLabelNl: "Bewaar",
    });
    await act(async () => mockRecorderProps.current?.onNeedsPractice?.());
    expect(onNeedsPractice).toHaveBeenCalledTimes(1);
  });
});

describe("SpeakingStudioCard", () => {
  test("C4: Klaar collapses without a pin, status or saved progress", async () => {
    const { getByRole, getByTestId, getByText, queryByLabelText, queryByTestId, queryByText } =
      await render(
        <SpeakingStudioCard
          shadowPrompt={PROMPT}
          promptLabelNl="Label"
          subtitleTagNl="Lippen"
          footerSlot={<Text>Voettekst</Text>}
        />
      );
    expect(getByText("Vrijblijvend oefenen (Lippen)")).toBeTruthy();
    expect(queryByText("Nog niet gesproken")).toBeNull();
    expect(queryByLabelText("Pin voor uitspraak")).toBeNull();
    expect(queryByTestId("recorder")).toBeNull();

    const header = getByRole("button");
    await fireEvent.press(header);
    expect(getByRole("button").props.accessibilityState).toMatchObject({ expanded: true });
    expect(getByText("Voettekst")).toBeTruthy();
    expect(getByText("Klaar")).toBeTruthy();

    await fireEvent.press(getByTestId("recorder"));
    expect(queryByTestId("recorder")).toBeNull();
    expect(queryByText("Voettekst")).toBeNull();
    for (const method of Object.values(speakingProgressRepository)) {
      expect(method).not.toHaveBeenCalled();
    }
  });
});
