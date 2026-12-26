import React from "react";
import { Text } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";
import { EmptyStateView } from "../../../src/components/suryoye-ui/EmptyStateView";

describe("EmptyStateView", () => {
  test("renders message and triggers default Terug action", async () => {
    const onAction = jest.fn();

    const { getByText, getByRole } = await render(
      <EmptyStateView message="Leestekst niet gevonden." onAction={onAction} />
    );

    expect(getByText("Leestekst niet gevonden.")).toBeTruthy();
    await fireEvent.press(getByRole("button", { name: "Terug" }));
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  test("renders optional title, icon, custom actionLabel, and growth variant", async () => {
    const onAction = jest.fn();

    const { getByText, getByRole } = await render(
      <EmptyStateView
        icon={<Text>LockIcon</Text>}
        title="Toets vergrendeld"
        message="Rond eerst het vorige hoofdstuk af."
        actionLabel="Ga terug"
        actionVariant="growth"
        actionHaptic="selection"
        onAction={onAction}
      />
    );

    expect(getByText("LockIcon")).toBeTruthy();
    expect(getByText("Toets vergrendeld")).toBeTruthy();
    expect(getByText("Rond eerst het vorige hoofdstuk af.")).toBeTruthy();

    await fireEvent.press(getByRole("button", { name: "Ga terug" }));
    expect(onAction).toHaveBeenCalledTimes(1);
  });
});
