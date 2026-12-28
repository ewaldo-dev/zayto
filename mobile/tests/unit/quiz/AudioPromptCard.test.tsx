import React from "react";
import { render, fireEvent } from "@testing-library/react-native";
import { AudioPromptCard } from "../../../src/features/quiz/components/AudioPromptCard";

describe("AudioPromptCard", () => {
  it("does not show a play countdown when examMode is enabled without playsLeft", async () => {
    const onPlayNormal = jest.fn();
    const { getByText, queryByText } = await render(
      <AudioPromptCard examMode onPlayNormal={onPlayNormal} />
    );

    expect(queryByText(/Nog \d+x beluisteren/)).toBeNull();
    expect(getByText("Tik om opnieuw te beluisteren")).toBeTruthy();
  });

  it("shows countdown, exposes disabled state, and blocks press when playsLeft is 0", async () => {
    const onPlayNormal = jest.fn();
    const { getByText, getByRole } = await render(
      <AudioPromptCard examMode playsLeft={0} onPlayNormal={onPlayNormal} />
    );

    expect(getByText("Maximum aantal keer afgespeeld")).toBeTruthy();
    const btn = getByRole("button", { name: "Speel audio af" });
    expect(btn.props.accessibilityState).toMatchObject({ disabled: true });
    await fireEvent.press(btn);
    expect(onPlayNormal).not.toHaveBeenCalled();
  });

  it("invokes onPlayNormal when pressed in unlimited examMode", async () => {
    const onPlayNormal = jest.fn();
    const { getByRole } = await render(<AudioPromptCard examMode onPlayNormal={onPlayNormal} />);
    await fireEvent.press(getByRole("button"));
    expect(onPlayNormal).toHaveBeenCalledTimes(1);
  });
});
