import React from "react";
import { StyleSheet, Text } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";
import { ExamGateView } from "../../../src/features/exam/components/ExamGateView";
import { ExamReportLayout } from "../../../src/features/exam/components/ExamReportLayout";
import { ExamShieldOverlay } from "../../../src/features/exam/components/ExamShieldOverlay";
import { ExamWarningBanner } from "../../../src/features/exam/components/ExamWarningBanner";
import { PillarScoreCard } from "../../../src/features/exam/components/PillarScoreCard";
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
    it("renders tested pillars with progress bars and hides progress bar for total === 0", async () => {
      const { getByText, getByLabelText, toJSON } = await render(
        <PillarScoreCard
          sectionLabel="SCORE PER PIJLER"
          headerSummary={{
            label: "Eindscore",
            value: "80% (8/10)",
            note: "Gehaald op normaal",
            passed: true,
          }}
          pillarScores={[
            {
              pillar: "serto_reading",
              label: "Serto lezen",
              correct: 4,
              total: 5,
              pct: 80,
              passed: true,
            },
            {
              pillar: "listening",
              label: "Luisteren",
              correct: 0,
              total: 0,
              pct: 100,
              passed: true,
            },
          ]}
        />
      );

      expect(getByText("Eindscore")).toBeTruthy();
      expect(getByText("80% (8/10)")).toBeTruthy();
      // Its own line below the score, so both survive 320dp with a large font.
      const note = getByText("Gehaald op normaal");
      expect(note.props.numberOfLines).toBeUndefined();
      expect(note.parent).not.toBe(getByText("80% (8/10)").parent);
      expect(getByText("Serto lezen").props.numberOfLines).toBeUndefined();
      expect(getByLabelText("Serto lezen: 80%, 4 van 5 goed, gehaald")).toBeTruthy();
      expect(getByLabelText("Luisteren: Niet getoetst")).toBeTruthy();
      expect(getByText("Niet getoetst")).toBeTruthy();

      const countProgressBars = (node: any): number => {
        if (!node || typeof node === "string") return 0;
        let count = node.props?.accessibilityRole === "progressbar" ? 1 : 0;
        for (const child of node.children ?? []) {
          count += countProgressBars(child);
        }
        return count;
      };
      // Only 1 progressbar (for Serto lezen), NOT for Luisteren (total === 0)
      expect(countProgressBars(toJSON())).toBe(1);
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
