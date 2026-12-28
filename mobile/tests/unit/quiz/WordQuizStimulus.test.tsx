import React from "react";
import { fireEvent, render } from "@testing-library/react-native";
import { WordQuizStimulus } from "../../../src/features/quiz/components/WordQuizStimulus";
import { useAppStore } from "../../../src/store/useAppStore";

jest.mock("lucide-react-native", () => ({
  Eye: "Eye",
  Volume2: "Volume2",
}));

jest.mock("../../../src/core/utils/hapticsUtils", () => ({
  triggerSelectionHaptic: jest.fn(),
  triggerImpactHaptic: jest.fn(),
  triggerNotificationHaptic: jest.fn(),
}));

const SAMPLE_WORD = {
  suraytSerto: "ܫܠܳܡܳܐ",
  suraytSertoUnvocalized: "ܫܠܡܐ",
  suraytLat: "shlomo",
};

describe("WordQuizStimulus", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useAppStore.setState({ scriptMode: "dual" });
  });

  test("shows dual script at repetitions <= 1 without hint pill", async () => {
    const onPlayAudio = jest.fn();
    const { getByText, queryByText, getByRole } = await render(
      <WordQuizStimulus
        mode="surayt_to_nl"
        scriptContext="follow_preference"
        word={SAMPLE_WORD}
        repetitions={1}
        onPlayAudio={onPlayAudio}
      />
    );

    expect(getByText("shlomo")).toBeTruthy();
    expect(queryByText("Uitspraak-hint")).toBeNull();

    const replayBtn = getByRole("button", { name: "Opnieuw horen" });
    await fireEvent.press(replayBtn);
    expect(onPlayAudio).toHaveBeenCalledTimes(1);

    const { triggerSelectionHaptic } = jest.requireMock("../../../src/core/utils/hapticsUtils");
    expect(triggerSelectionHaptic).not.toHaveBeenCalled();
  });

  test("hides Latin and shows accessible Uitspraak-hint at repetitions === 2 until revealed", async () => {
    const onReveal = jest.fn();
    const { queryByText, getByRole, rerender } = await render(
      <WordQuizStimulus
        mode="surayt_to_nl"
        scriptContext="follow_preference"
        word={SAMPLE_WORD}
        repetitions={2}
        latinHintRevealed={false}
        onRevealLatinHint={onReveal}
      />
    );

    expect(queryByText("shlomo")).toBeNull();
    const hintBtn = getByRole("button", { name: "Uitspraak-hint" });
    await fireEvent.press(hintBtn);
    expect(onReveal).toHaveBeenCalledTimes(1);

    await rerender(
      <WordQuizStimulus
        mode="surayt_to_nl"
        scriptContext="follow_preference"
        word={SAMPLE_WORD}
        repetitions={2}
        latinHintRevealed={true}
        onRevealLatinHint={onReveal}
      />
    );
    expect(queryByText("Uitspraak-hint")).toBeNull();
    expect(queryByText("shlomo")).toBeTruthy();
  });

  test("hides both Latin and hint pill at repetitions >= 3", async () => {
    const { queryByText } = await render(
      <WordQuizStimulus
        mode="surayt_to_nl"
        scriptContext="follow_preference"
        word={SAMPLE_WORD}
        repetitions={3}
        onRevealLatinHint={jest.fn()}
      />
    );

    expect(queryByText("shlomo")).toBeNull();
    expect(queryByText("Uitspraak-hint")).toBeNull();
  });

  test("omits Opnieuw horen when onPlayAudio is undefined (silent mode)", async () => {
    const { queryByRole } = await render(
      <WordQuizStimulus
        mode="surayt_to_nl"
        scriptContext="follow_preference"
        word={SAMPLE_WORD}
        repetitions={0}
      />
    );
    expect(queryByRole("button", { name: "Opnieuw horen" })).toBeNull();
  });

  test("renders unvocalized Serto with fallback when suraytSertoUnvocalized is null", async () => {
    const unvoc = await render(
      <WordQuizStimulus
        mode="serto_only_to_nl"
        scriptContext="force_serto"
        word={SAMPLE_WORD}
        useUnvocalizedSerto
      />
    );
    expect(unvoc.getByText("\u2009ܫܠܡܐ\u2009")).toBeTruthy();

    const fallback = await render(
      <WordQuizStimulus
        mode="serto_only_to_nl"
        scriptContext="force_serto"
        word={{ ...SAMPLE_WORD, suraytSertoUnvocalized: null }}
        useUnvocalizedSerto
      />
    );
    expect(fallback.getByText("\u2009ܫܠܳܡܳܐ\u2009")).toBeTruthy();
  });

  test("suppresses hint and audio pills in examMode", async () => {
    const { queryByRole } = await render(
      <WordQuizStimulus
        mode="surayt_to_nl"
        scriptContext="force_serto"
        word={SAMPLE_WORD}
        repetitions={2}
        onRevealLatinHint={jest.fn()}
        onPlayAudio={jest.fn()}
        examMode
      />
    );
    expect(queryByRole("button", { name: "Uitspraak-hint" })).toBeNull();
    expect(queryByRole("button", { name: "Opnieuw horen" })).toBeNull();
  });

  test("latin_only shows Latin translation prompts without Serto or progressive hints", async () => {
    useAppStore.setState({ scriptMode: "latin_only" });
    const { getByText, queryByText, queryByRole } = await render(
      <WordQuizStimulus
        mode="surayt_to_nl"
        scriptContext="follow_preference"
        word={SAMPLE_WORD}
        repetitions={2}
        onRevealLatinHint={jest.fn()}
      />
    );

    expect(getByText("shlomo")).toBeTruthy();
    expect(queryByText("\u2009ܫܠܳܡܳܐ\u2009")).toBeNull();
    expect(queryByRole("button", { name: "Uitspraak-hint" })).toBeNull();
  });

  test("serto_only translation prompts hide Latin and the hint pill", async () => {
    useAppStore.setState({ scriptMode: "serto_only" });
    const { getByText, queryByText, queryByRole } = await render(
      <WordQuizStimulus
        mode="surayt_to_nl"
        scriptContext="follow_preference"
        word={SAMPLE_WORD}
        repetitions={2}
        onRevealLatinHint={jest.fn()}
      />
    );

    expect(getByText("\u2009ܫܠܳܡܳܐ\u2009")).toBeTruthy();
    expect(queryByText("shlomo")).toBeNull();
    expect(queryByRole("button", { name: "Uitspraak-hint" })).toBeNull();
  });

  test("Serto reading tasks and exams stay Serto even with latin_only", async () => {
    useAppStore.setState({ scriptMode: "latin_only" });
    const reading = await render(
      <WordQuizStimulus
        mode="serto_only_to_nl"
        scriptContext="force_serto"
        word={SAMPLE_WORD}
      />
    );
    expect(reading.getByText("\u2009ܫܠܳܡܳܐ\u2009")).toBeTruthy();
    expect(reading.queryByText("shlomo")).toBeNull();

    const exam = await render(
      <WordQuizStimulus
        mode="surayt_to_nl"
        scriptContext="force_serto"
        word={SAMPLE_WORD}
        repetitions={0}
        examMode
      />
    );
    expect(exam.getByText("\u2009ܫܠܳܡܳܐ\u2009")).toBeTruthy();
    expect(exam.queryByText("shlomo")).toBeNull();
  });
});
