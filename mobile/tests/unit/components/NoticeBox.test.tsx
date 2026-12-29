import React from "react";
import { Text } from "react-native";
import { fireEvent, render, within } from "@testing-library/react-native";
import { NoticeBox, NoticeBoxTone, resolveNoticeBoxColors, SuryoyeButton } from "@suryoye-ui";
import { buildSuryoyeTheme } from "../../../src/theme/colors";

interface HostNode {
  type: string;
  props: Record<string, unknown>;
  children: (HostNode | string)[] | null;
}

/** Collects strings that sit directly under a non-Text host view (a native render crash). */
function collectRawStrings(node: HostNode | string | null, parentType = "root"): string[] {
  if (node === null) return [];
  if (typeof node === "string") return parentType === "Text" ? [] : [node];
  return (node.children ?? []).flatMap((child) => collectRawStrings(child, node.type));
}

describe("NoticeBox", () => {
  test.each<NoticeBoxTone>(["neutral", "info", "success", "warning", "error"])(
    "renders %s tone with title, primitive string child, and icon",
    async (tone) => {
      const theme = buildSuryoyeTheme("light");
      const expected = resolveNoticeBoxColors(tone, theme);

      const { getByTestId, getByText } = await render(
        <NoticeBox
          testID={`notice-${tone}`}
          tone={tone}
          title={`Titel ${tone}`}
          icon={<Text>I</Text>}
        >
          {`Bericht ${tone}`}
        </NoticeBox>
      );

      const box = getByTestId(`notice-${tone}`);
      expect(box.props.accessible).toBeUndefined();
      expect(box.props.accessibilityRole).toBeUndefined();
      expect(box.props.accessibilityLiveRegion).toBeUndefined();
      expect(box.props.style).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            backgroundColor: expected.background,
            borderColor: expected.border,
          }),
        ])
      );
      expect(getByText(`Titel ${tone}`)).toBeTruthy();
      expect(getByText(`Bericht ${tone}`)).toBeTruthy();
    }
  );

  test("wraps numeric children and renders custom ReactNode children directly", async () => {
    const { getByText, rerender } = await render(<NoticeBox>{42}</NoticeBox>);
    expect(getByText("42")).toBeTruthy();

    await rerender(
      <NoticeBox>
        <Text testID="custom-child">Eigen inhoud</Text>
      </NoticeBox>
    );
    expect(getByText("Eigen inhoud")).toBeTruthy();
  });

  test("joins expression and text children into a single Text", async () => {
    const intro = "Eerste zin.";
    const { getByText, toJSON } = await render(
      <NoticeBox>
        {intro} Tweede zin met {3} delen.
      </NoticeBox>
    );
    expect(getByText("Eerste zin. Tweede zin met 3 delen.")).toBeTruthy();
    expect(collectRawStrings(toJSON() as unknown as HostNode)).toEqual([]);
  });

  test("wraps loose strings next to element, fragment, and empty children", async () => {
    const { getByText, toJSON } = await render(
      <NoticeBox>
        Let op:
        <Text>Eigen element</Text>
        {false}
        {null}
        <>
          Fragment met {2} delen
          <Text>Tweede element</Text>
        </>
      </NoticeBox>
    );
    expect(getByText("Let op:")).toBeTruthy();
    expect(getByText("Eigen element")).toBeTruthy();
    expect(getByText("Fragment met 2 delen")).toBeTruthy();
    expect(getByText("Tweede element")).toBeTruthy();
    expect(collectRawStrings(toJSON() as unknown as HostNode)).toEqual([]);
  });

  test.each<NoticeBoxTone>(["neutral", "success", "warning", "error"])(
    "groups action-less live %s notices into one stop but never swallows an action",
    async (tone) => {
      const { getByTestId, rerender } = await render(
        <NoticeBox testID="grouped" tone={tone} live>
          Melding
        </NoticeBox>
      );
      expect(getByTestId("grouped").props.accessible).toBe(true);

      await rerender(
        <NoticeBox testID="grouped" tone={tone} live action={<Text>Actie</Text>}>
          Melding
        </NoticeBox>
      );
      expect(getByTestId("grouped").props.accessible).toBeUndefined();
    }
  );

  test("hides the decorative icon slot from screen readers", async () => {
    const { getByTestId } = await render(
      <NoticeBox testID="icon-notice" icon={<Text>65%</Text>}>
        Melding
      </NoticeBox>
    );
    const box = within(getByTestId("icon-notice"));
    expect(box.queryByText("65%")).toBeNull();
    expect(box.getByText("65%", { includeHiddenElements: true })).toBeTruthy();
  });

  test("sets live region and alert role appropriately when live is true", async () => {
    const { getByTestId, rerender } = await render(
      <NoticeBox testID="live-notice" tone="success" live>
        Goed!
      </NoticeBox>
    );
    expect(getByTestId("live-notice").props.accessibilityLiveRegion).toBe("polite");
    expect(getByTestId("live-notice").props.accessibilityRole).toBeUndefined();

    await rerender(
      <NoticeBox testID="live-notice" tone="warning" live>
        Let op
      </NoticeBox>
    );
    expect(getByTestId("live-notice").props.accessibilityLiveRegion).toBe("polite");
    expect(getByTestId("live-notice").props.accessibilityRole).toBe("alert");

    await rerender(
      <NoticeBox testID="live-notice" tone="error" live>
        Fout
      </NoticeBox>
    );
    expect(getByTestId("live-notice").props.accessibilityLiveRegion).toBe("polite");
    expect(getByTestId("live-notice").props.accessibilityRole).toBe("alert");
  });

  test("keeps action controls focusable and pressable", async () => {
    const onPress = jest.fn();
    const { getByRole } = await render(
      <NoticeBox
        tone="error"
        live
        title="Opslaan mislukt"
        action={<SuryoyeButton label="Opnieuw" onPress={onPress} />}
      >
        Probeer het later nog eens.
      </NoticeBox>
    );

    await fireEvent.press(getByRole("button", { name: "Opnieuw" }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test("keeps info visually distinct from error in both light and dark modes", () => {
    for (const mode of ["light", "dark"] as const) {
      const theme = buildSuryoyeTheme(mode);
      const info = resolveNoticeBoxColors("info", theme);
      const error = resolveNoticeBoxColors("error", theme);
      expect(info.background).not.toBe(error.background);
      expect(info.border).not.toBe(error.border);
      expect(info.border).not.toBe(theme.primary);
    }
  });
});
