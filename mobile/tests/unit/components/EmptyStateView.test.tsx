import React from "react";
import { StyleSheet, Text } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";
import { EmptyStateView } from "@suryoye-ui";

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

  test("inline variant omits flex: 1, uses compact typography, and hides button when onAction is undefined", async () => {
    const { getByText, queryByRole } = await render(
      <EmptyStateView
        variant="inline"
        message="Geen items gevonden."
        actionLabel="Opnieuw tonen"
        onAction={undefined}
      />
    );

    const msgNode = getByText("Geen items gevonden.");
    const msgStyle = StyleSheet.flatten(msgNode.props.style);
    expect(msgStyle.fontSize).toBe(13.5);
    expect(msgStyle.lineHeight).toBe(20);

    const container = msgNode.parent;
    const containerStyle = StyleSheet.flatten(container?.props.style);
    expect(containerStyle.flex).toBeUndefined();
    expect(containerStyle.gap).toBe(8);

    // Only the message Text node is rendered when title and onAction are omitted
    const nonNullChildren = (container?.children ?? []).filter(Boolean);
    expect(nonNullChildren).toHaveLength(1);
    expect(queryByRole("button")).toBeNull();
  });
});
