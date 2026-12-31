import React from "react";
import { StyleSheet } from "react-native";
import { render } from "@testing-library/react-native";
import {
  GoalProgressCard,
  OpenSettingsButton,
  SheetOptionRow,
  SmoothProgressBar,
} from "@suryoye-ui";
import { PillarScoreCard } from "../../../src/features/exam/components/PillarScoreCard";
import { buildExamScoreRows } from "../../../src/features/exam/model/examResultModel";
import { OnboardingProfileStep } from "../../../src/features/onboarding/components/OnboardingProfileStep";
import { useAppStore } from "../../../src/store/useAppStore";
import { buildSuryoyeTheme, type ThemeMode } from "../../../src/theme/colors";

jest.mock("lucide-react-native", () => new Proxy({}, { get: () => () => null }));

interface JsonNode {
  props: Record<string, unknown>;
  children?: (JsonNode | string)[] | null;
}

function collectBars(node: unknown, acc: { track?: string; fill?: string }[] = []) {
  if (!node || typeof node !== "object") return acc;
  if (Array.isArray(node)) {
    node.forEach((child) => collectBars(child, acc));
    return acc;
  }
  const { props, children } = node as JsonNode;
  if (props.accessibilityRole === "progressbar") {
    const color = (style: unknown) =>
      (StyleSheet.flatten(style as never) as { backgroundColor?: string }).backgroundColor;
    acc.push({
      track: color(props.style),
      fill: color((children?.[0] as JsonNode).props.style),
    });
  }
  collectBars(children, acc);
  return acc;
}

describe.each<ThemeMode>(["light", "dark"])("progress and selection tokens (%s)", (mode) => {
  const theme = buildSuryoyeTheme(mode);

  beforeEach(() => {
    useAppStore.setState({ themeMode: mode });
  });

  test("progress bars use indicator fills with a matching track", async () => {
    const plain = await render(<SmoothProgressBar progressPct={50} />);
    expect(collectBars(plain.toJSON())).toEqual([
      { track: theme.border, fill: theme.primaryIndicator },
    ]);
    const saffron = await render(
      <GoalProgressCard title="Dagdoel" meta="1/2" progressPct={50} tone="saffron" />
    );
    expect(collectBars(saffron.toJSON())).toEqual([
      { track: theme.surface, fill: theme.saffronIndicator },
    ]);
    const olive = await render(
      <GoalProgressCard title="Dagdoel" meta="2/2" progressPct={100} tone="olive" />
    );
    expect(collectBars(olive.toJSON())).toEqual([
      { track: theme.borderStrong, fill: theme.oliveIndicator },
    ]);
  });

  test("exam pillar bars use indicator fills", async () => {
    const view = await render(
      <PillarScoreCard
        total={{ correct: 4, total: 6, state: "neutral", noteNl: "" }}
        rows={buildExamScoreRows([
          { pillar: "a", label: "Luisteren", correct: 3, total: 3, pct: 100 },
          { pillar: "b", label: "Lezen", correct: 1, total: 3, pct: 33 },
        ])}
      />
    );
    expect(collectBars(view.toJSON()).map((bar) => bar.fill)).toEqual([
      theme.oliveIndicator,
      theme.primaryIndicator,
    ]);
  });

  test("selected rows and radios have a visible edge", async () => {
    const row = await render(<SheetOptionRow title="Alles" selected onPress={jest.fn()} />);
    expect(StyleSheet.flatten(row.getByRole("button").props.style).borderColor).toBe(
      theme.primaryIndicator
    );

    const step = await render(
      <OnboardingProfileStep
        theme={theme}
        startPoint="heritage"
        hasRestoreIssue={false}
        onSelect={jest.fn()}
      />
    );
    const [unselected, selected] = step.getAllByRole("radio");
    expect(StyleSheet.flatten(selected.props.style).borderColor).toBe(theme.primaryIndicator);
    expect(StyleSheet.flatten(unselected.props.style).borderColor).toBe(theme.border);
    expect(selected.props.accessibilityState).toMatchObject({ selected: true, checked: true });
    expect(unselected.props.accessibilityState).toMatchObject({ selected: false, checked: false });
  });

  test("the settings button follows the alignment of its container", async () => {
    const view = await render(<OpenSettingsButton onPress={jest.fn()} />);
    expect(StyleSheet.flatten(view.getByRole("button").props.style).alignSelf).toBeUndefined();
  });
});
