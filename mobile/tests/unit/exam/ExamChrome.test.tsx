import React from "react";
import { StyleSheet, Text } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";
import { ExamGateView } from "../../../src/features/exam/components/ExamGateView";
import { ExamReportLayout } from "../../../src/features/exam/components/ExamReportLayout";
import { ExamShieldOverlay } from "../../../src/features/exam/components/ExamShieldOverlay";
import { ExamWarningBanner } from "../../../src/features/exam/components/ExamWarningBanner";
import { PillarScoreCard } from "../../../src/features/exam/components/PillarScoreCard";
import { buildExamScoreRows } from "../../../src/features/exam/model/examResultModel";
import { buildSuryoyeTheme } from "../../../src/theme/colors";

jest.mock("lucide-react-native", () => ({
  AlertTriangle: () => null,
  ArrowRight: () => null,
  CheckCircle2: () => null,
  Lock: () => null,
  ShieldAlert: () => null,
  XCircle: () => null,
}));

describe("ExamChrome components", () => {
  const lightTheme = buildSuryoyeTheme("light");

  describe("ExamWarningBanner", () => {
    it("uses NoticeBox error tokens for error tone and disables selection", async () => {
      const { getByRole, getByText } = await render(
        <ExamWarningBanner message="Waarschuwing: app verlaten" />
      );
      const banner = getByRole("alert");
      const bannerStyle = StyleSheet.flatten(banner.props.style) as {
        backgroundColor?: string;
        borderColor?: string;
      };
      expect(bannerStyle.backgroundColor).toBe(lightTheme.primarySoft);
      expect(bannerStyle.borderColor).toBe(lightTheme.primaryIndicator);

      const textNode = getByText("Waarschuwing: app verlaten");
      expect(textNode.props.selectable).toBe(false);
      expect((StyleSheet.flatten(textNode.props.style) as { color?: string }).color).toBe(
        lightTheme.errorText
      );
    });

    it("supports warning tone via NoticeBox warning tokens", async () => {
      const { getByRole } = await render(<ExamWarningBanner message="Let op" tone="warning" />);
      const bannerStyle = StyleSheet.flatten(getByRole("alert").props.style) as {
        backgroundColor?: string;
        borderColor?: string;
      };
      expect(StyleSheet.flatten(getByRole("alert").props.style).paddingVertical).toBe(12);
      expect(bannerStyle.backgroundColor).toBe(lightTheme.goldSoft);
      expect(bannerStyle.borderColor).toBe(lightTheme.goldBorder);
    });
  });

  describe("ExamShieldOverlay", () => {
    it("returns null when both flags are false", async () => {
      const { queryByTestId } = await render(
        <ExamShieldOverlay isPrivacyShielded={false} isSplitScreenBlocked={false} />
      );
      expect(queryByTestId("exam-shield-overlay")).toBeNull();
    });

    it("renders touch-blocking elevated overlay and prioritizes split-screen over privacy", async () => {
      const { getByTestId, getByText } = await render(
        <ExamShieldOverlay isPrivacyShielded={true} isSplitScreenBlocked={true} />
      );
      const overlay = getByTestId("exam-shield-overlay");
      const style = StyleSheet.flatten(overlay.props.style) as {
        zIndex?: number;
        elevation?: number;
      };
      expect(style.zIndex).toBe(99);
      expect(style.elevation).toBe(20);
      expect(overlay.props.pointerEvents).toBe("auto");
      expect(overlay.props.onStartShouldSetResponder()).toBe(true);
      expect(overlay.props.accessibilityViewIsModal).toBe(true);

      const title = getByText("Sluit split-screen om verder te gaan");
      expect(title.props.selectable).toBe(false);
    });

    it("renders privacy pause copy when only isPrivacyShielded is true", async () => {
      const { getByText } = await render(
        <ExamShieldOverlay isPrivacyShielded={true} isSplitScreenBlocked={false} />
      );
      expect(getByText("Toets gepauzeerd").props.selectable).toBe(false);
    });
  });

  describe("ExamGateView", () => {
    it("renders Part 2 primary defaults and Part 1 terracotta overrides", async () => {
      const onStart = jest.fn();
      const onBack = jest.fn();
      const { getByText, rerender } = await render(
        <ExamGateView examTitle="Hoofdstuktoets" onStartRemediation={onStart} onBack={onBack} />
      );

      expect(getByText("Eerst even je fouten oefenen")).toBeTruthy();
      await fireEvent.press(getByText("Oefen mijn fouten (5 vragen)"));
      expect(onStart).toHaveBeenCalledTimes(1);

      await rerender(
        <ExamGateView
          examTitle="Fasetoets 1"
          title="Eerst je fouten oefenen"
          primaryLabel="Fouten oefenen (5 vragen)"
          backLabel="Terug naar leerpad"
          tone="terracotta"
          onStartRemediation={onStart}
          onBack={onBack}
        />
      );

      expect(getByText("Eerst je fouten oefenen")).toBeTruthy();
      await fireEvent.press(getByText("Terug naar leerpad"));
      expect(onBack).toHaveBeenCalledTimes(1);
    });
  });

  describe("PillarScoreCard", () => {
    const pillar = (label: string, correct: number, total: number) => ({
      pillar: label,
      label,
      correct,
      total,
      pct: total > 0 ? Math.round((correct / total) * 100) : 100,
    });

    const renderCard = () =>
      render(
        <PillarScoreCard
          total={{
            correct: 9,
            total: 12,
            state: "passed",
            noteNl: "75% goed, nodig op normaal: 9",
          }}
          rows={[
            ...buildExamScoreRows([
              pillar("Serto lezen", 3, 3),
              pillar("Luisteren", 1, 3),
              pillar("Productie", 0, 0),
            ]),
            {
              ...pillar("Verbindingsvormen", 3, 6),
              state: "neutral",
              noteNl: "Nog niet afgevinkt",
              accessibilityLabelNl: "Verbindingsvormen: 3 van de 6 goed, nog niet afgevinkt",
            },
          ]}
        />
      );

    const colorOf = (node: { props: { style?: unknown } }) =>
      (StyleSheet.flatten(node.props.style as never) as { color?: string }).color;

    it("shows one line per section, with a percentage for the total only", async () => {
      const view = await renderCard();
      expect(view.getByText("9 van de 12")).toBeTruthy();
      expect(view.getByText("75% goed, nodig op normaal: 9")).toBeTruthy();
      expect(view.getAllByText(/%/)).toHaveLength(1);
      expect(view.getAllByText(/^Nodig: /)).toHaveLength(1);
      expect(view.getByText("Nodig: 2")).toBeTruthy();
      expect(view.getByText("Nog niet afgevinkt")).toBeTruthy();
      expect(view.getByText("Niet getoetst")).toBeTruthy();
    });

    it("colors every line by its own result", async () => {
      const view = await renderCard();
      expect(colorOf(view.getByText("9 van de 12"))).toBe(lightTheme.oliveText);
      expect(colorOf(view.getByText("1 van de 3"))).toBe(lightTheme.errorText);
      expect(colorOf(view.getByText("3 van de 6"))).toBe(lightTheme.textSecondary);
    });

    it("reads every line as one label", async () => {
      const view = await renderCard();
      for (const label of [
        "Totaal: 9 van de 12 goed. 75% goed, nodig op normaal: 9",
        "Serto lezen: 3 van de 3 goed, gehaald",
        "Luisteren: 1 van de 3 goed, 2 nodig, niet gehaald",
        "Productie: Niet getoetst",
        "Verbindingsvormen: 3 van de 6 goed, nog niet afgevinkt",
      ]) {
        expect(view.getByLabelText(label)).toBeTruthy();
      }
    });

    it("has a bar for every tested section only", async () => {
      const view = await renderCard();
      const countBars = (node: any): number => {
        if (!node || typeof node === "string") return 0;
        const own = node.props?.accessibilityRole === "progressbar" ? 1 : 0;
        return (node.children ?? []).reduce(
          (sum: number, child: any) => sum + countBars(child),
          own
        );
      };
      expect(countBars(view.toJSON())).toBe(3);
    });

    it("moves the score below a long name instead of breaking the word", async () => {
      const view = await renderCard();
      const name = view.getByText("Verbindingsvormen");
      expect(name.props.numberOfLines).toBeUndefined();
      expect(StyleSheet.flatten(name.props.style)).toMatchObject({ flexBasis: "auto" });
      expect(StyleSheet.flatten(name.props.style).flex).toBeUndefined();
      expect(StyleSheet.flatten(name.parent?.props.style)).toMatchObject({ flexWrap: "wrap" });
    });
  });

  describe("ExamReportLayout", () => {
    it("has the insets as padding in its first render, so the content does not jump", async () => {
      const view = await render(
        <SafeAreaInsetsContext.Provider value={{ top: 48, right: 0, bottom: 24, left: 0 }}>
          <ExamReportLayout hero={null} pillarScoreCard={null} actions={null} />
        </SafeAreaInsetsContext.Provider>
      );
      const shell = StyleSheet.flatten(view.getByTestId("exam-report").props.style);
      expect(shell).toMatchObject({
        paddingTop: 48,
        paddingBottom: 24,
        backgroundColor: lightTheme.background,
      });
      expect(JSON.stringify(view.toJSON())).not.toContain("RNCSafeAreaView");
    });

    it("renders without a safe area provider", async () => {
      const view = await render(
        <ExamReportLayout hero={null} pillarScoreCard={null} actions={null} />
      );
      expect(StyleSheet.flatten(view.getByTestId("exam-report").props.style)).toMatchObject({
        paddingTop: 0,
        paddingBottom: 0,
      });
    });

    it("renders hero, optional abortReason, pillarScoreCard, children, and actions slots", async () => {
      const { getByText } = await render(
        <ExamReportLayout
          hero={<Text>HeroSlot</Text>}
          abortReason="Toets voortijdig afgebroken."
          pillarScoreCard={<Text>PillarSlot</Text>}
          actions={<Text>ActionsSlot</Text>}
        >
          <Text>MissedSlot</Text>
        </ExamReportLayout>
      );

      expect(getByText("HeroSlot")).toBeTruthy();
      expect(getByText("Toets voortijdig afgebroken.")).toBeTruthy();
      expect(getByText("PillarSlot")).toBeTruthy();
      expect(getByText("MissedSlot")).toBeTruthy();
      expect(getByText("ActionsSlot")).toBeTruthy();
    });
  });
});
