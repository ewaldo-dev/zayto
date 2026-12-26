import { render } from "@testing-library/react-native";
import { StyleSheet, Text, View } from "react-native";
import {
  PathRailNode,
  PathStopRow,
} from "../../../src/features/learning-path/components/PathRailNode";
import { useAppStore } from "../../../src/store/useAppStore";
import { SURYOYE_PALETTE } from "../../../src/theme/colors";

jest.mock("lucide-react-native", () => ({
  Check: () => null,
  Lock: () => null,
}));

describe("PathRailNode and PathStopRow", () => {
  beforeEach(() => {
    useAppStore.setState({ themeMode: "light" });
  });

  afterEach(() => {
    useAppStore.setState({ themeMode: "light" });
  });

  test("renders compact 20px done node with theme.olive connector in dark mode", async () => {
    useAppStore.setState({ themeMode: "dark" });

    const { toJSON, unmount } = await render(
      <PathRailNode
        variant="done"
        topConnector="completed"
        bottomConnector="completedMuted"
      />
    );

    const root = toJSON() as unknown as {
      children: Array<{ props: Record<string, unknown> }>;
    };
    const topLine = StyleSheet.flatten(
      root.children[0].props.style as Parameters<typeof StyleSheet.flatten>[0]
    );
    const doneCircle = StyleSheet.flatten(
      root.children[1].props.style as Parameters<typeof StyleSheet.flatten>[0]
    );
    const bottomLine = StyleSheet.flatten(
      root.children[2].props.style as Parameters<typeof StyleSheet.flatten>[0]
    );

    expect(topLine).toMatchObject({
      backgroundColor: SURYOYE_PALETTE.dark.olive,
      opacity: 1,
    });
    expect(topLine?.backgroundColor).not.toBe(SURYOYE_PALETTE.dark.oliveText);
    expect(doneCircle).toMatchObject({
      width: 20,
      height: 20,
      borderRadius: 10,
      backgroundColor: SURYOYE_PALETTE.dark.olive,
    });
    expect(bottomLine).toMatchObject({
      backgroundColor: SURYOYE_PALETTE.dark.olive,
      opacity: 0.55,
    });
    await unmount();
  });

  test("renders active node tones and label", async () => {
    const { getByText, rerender } = await render(
      <PathRailNode
        variant="active"
        tone="primary"
        label="3"
        topConnector="hidden"
        bottomConnector="default"
      />
    );
    expect(getByText("3")).toBeTruthy();

    await rerender(
      <PathRailNode
        variant="active"
        tone="saffron"
        label="F1"
        topConnector="completed"
        bottomConnector="hidden"
      />
    );
    const saffronLabel = getByText("F1");
    expect(StyleSheet.flatten(saffronLabel.props.style)).toMatchObject({
      color: SURYOYE_PALETTE.light.onSaffron,
    });

    await rerender(
      <PathRailNode
        variant="active"
        tone="terracotta"
        label="!"
        topConnector="completed"
        bottomConnector="hidden"
      />
    );
    const terracottaLabel = getByText("!");
    expect(StyleSheet.flatten(terracottaLabel.props.style)).toMatchObject({
      color: SURYOYE_PALETTE.light.onTerracotta,
    });
  });

  test("renders ready, remediation, idle, locked, examReady, and storyAvailable variants", async () => {
    const { getByText, rerender } = await render(
      <PathRailNode
        variant="ready"
        label="4"
        topConnector="default"
        bottomConnector="default"
      />
    );
    expect(StyleSheet.flatten(getByText("4").props.style)).toMatchObject({
      color: SURYOYE_PALETTE.light.primaryText,
    });

    await rerender(
      <PathRailNode
        variant="remediation"
        label="5"
        topConnector="default"
        bottomConnector="default"
      />
    );
    expect(StyleSheet.flatten(getByText("5").props.style)).toMatchObject({
      color: SURYOYE_PALETTE.light.terracottaText,
    });

    await rerender(
      <PathRailNode
        variant="idle"
        label="S2"
        compactLabel
        topConnector="default"
        bottomConnector="default"
      />
    );
    expect(StyleSheet.flatten(getByText("S2").props.style)).toMatchObject({
      fontSize: 10,
      color: SURYOYE_PALETTE.light.textMuted,
    });

    for (const variant of ["locked", "examReady", "storyAvailable"] as const) {
      await rerender(
        <PathRailNode
          variant={variant}
          topConnector="default"
          bottomConnector="default"
          icon={<Text>{variant}</Text>}
        />
      );
      expect(getByText(variant)).toBeTruthy();
    }
  });

  test("PathStopRow attaches onLayout directly on its root stopRow view", async () => {
    const onLayout = jest.fn();
    const { toJSON, getByText } = await render(
      <PathStopRow
        rail={{
          variant: "active",
          topConnector: "hidden",
          bottomConnector: "default",
          label: "1",
        }}
        onLayout={onLayout}
      >
        <View>
          <Text>Inhoud</Text>
        </View>
      </PathStopRow>
    );

    expect(getByText("Inhoud")).toBeTruthy();
    const root = toJSON() as unknown as { props: Record<string, unknown> };
    expect(root.props.onLayout).toBe(onLayout);
    expect(
      StyleSheet.flatten(root.props.style as Parameters<typeof StyleSheet.flatten>[0])
    ).toMatchObject({
      flexDirection: "row",
      alignItems: "stretch",
    });
  });
});
