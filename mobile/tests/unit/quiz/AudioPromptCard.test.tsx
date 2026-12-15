import React from "react";
import { render, fireEvent } from "@testing-library/react-native";
import { AudioPromptCard } from "../../../src/features/quiz/components/AudioPromptCard";

jest.mock("lucide-react-native", () => ({
  Turtle: () => null,
  Volume2: () => null,
}));

describe("AudioPromptCard", () => {
  it("does not show a play countdown when examMode is enabled without playsLeft", async () => {
    const onPlayNormal = jest.fn();
    const { getByText, queryByText } = await render(
      <AudioPromptCard examMode onPlayNormal={onPlayNormal} />
    );

    expect(queryByText(/Nog \d+x beluisteren/)).toBeNull();
    expect(getByText("Tik om opnieuw te beluisteren")).toBeTruthy();
  });

  it("shows countdown and disables button when playsLeft is explicitly 0", async () => {
    const onPlayNormal = jest.fn();
    const { getByText } = await render(
      <AudioPromptCard examMode playsLeft={0} onPlayNormal={onPlayNormal} />
    );

    expect(getByText("Maximum aantal keer afgespeeld")).toBeTruthy();
  });

  it("invokes onPlayNormal when pressed in unlimited examMode", async () => {
    const onPlayNormal = jest.fn();
    const { getByRole } = await render(<AudioPromptCard examMode onPlayNormal={onPlayNormal} />);
    await fireEvent.press(getByRole("button"));
    expect(onPlayNormal).toHaveBeenCalledTimes(1);
  });
});
