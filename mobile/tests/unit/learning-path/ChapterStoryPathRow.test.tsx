import React from "react";
import { StyleSheet } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";
import * as Haptics from "expo-haptics";
import type { ChapterStoryDefinition } from "../../../src/features/chapter-story/model/chapterStoryCurriculum";
import { ChapterStoryPathRow } from "../../../src/features/learning-path/components/ChapterStoryPathRow";
import { useAppStore } from "../../../src/store/useAppStore";
import { buildSuryoyeTheme } from "../../../src/theme/colors";

const STORY = { id: "story_1", titleNl: "Op bezoek" } as ChapterStoryDefinition;
const LABEL = "Hoofdstukverhaal: Op bezoek";

describe("ChapterStoryPathRow", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useAppStore.setState({ themeMode: "light" });
  });

  test("renders an available story as one accented card with a visual Lees pill", async () => {
    const onPress = jest.fn();
    const { getAllByRole, getByLabelText, getByText } = await render(
      <ChapterStoryPathRow story={STORY} state="available" progress={undefined} onPress={onPress} />
    );

    const card = getByLabelText(LABEL);
    expect(getByText("Lees")).toBeTruthy();
    expect(getAllByRole("button")).toHaveLength(1);
    expect(StyleSheet.flatten(card.props.style).borderColor).toBe(
      buildSuryoyeTheme("light").primaryIndicator
    );

    await fireEvent.press(getByText("Lees"));

    expect(onPress).toHaveBeenCalledTimes(1);
    expect(Haptics.selectionAsync).not.toHaveBeenCalled();
  });

  test("keeps the compact rail row for completed and locked stories", async () => {
    const { queryByText, getByText, rerender } = await render(
      <ChapterStoryPathRow
        story={STORY}
        state="completed"
        progress={{ storyId: "story_1", bestScore: 80, completedAt: 1 }}
        onPress={jest.fn()}
      />
    );

    expect(queryByText("Lees")).toBeNull();
    expect(getByText("Verhaal (80%)")).toBeTruthy();

    await rerender(
      <ChapterStoryPathRow story={STORY} state="locked" progress={undefined} onPress={jest.fn()} />
    );

    expect(queryByText("Lees")).toBeNull();
    expect(getByText("Verhaal")).toBeTruthy();
  });
});
