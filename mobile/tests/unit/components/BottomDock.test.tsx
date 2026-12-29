import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { render } from "@testing-library/react-native";
import { BottomDock } from "@suryoye-ui";
import { StoryComprehensionView } from "../../../src/features/chapter-story/components/StoryComprehensionView";
import { LessonFooterBar } from "../../../src/features/lesson/components/LessonFooterBar";
import { ReadingAudioBar } from "../../../src/features/reading/components/ReadingAudioBar";
import { WritingActionBar } from "../../../src/features/writing/components/WritingActionBar";
import { buildSuryoyeTheme } from "../../../src/theme/colors";

const THEME = buildSuryoyeTheme("light");
let mockBottomInset = 0;

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: mockBottomInset, left: 0, right: 0 }),
}));
jest.mock("lucide-react-native", () => new Proxy({}, { get: () => () => null }));

type Screen = Awaited<ReturnType<typeof render>>;

const dockStyle = (screen: Screen) => StyleSheet.flatten(screen.getByTestId("dock").props.style);

/** Style of the dock around `node`: its closest ancestor with a hairline top border. */
function dockStyleAround(node: ReturnType<Screen["getByRole"]>) {
  let current: typeof node | null = node;
  while (current) {
    const style = StyleSheet.flatten(current.props.style);
    if (style?.borderTopWidth === StyleSheet.hairlineWidth) return style;
    current = current.parent;
  }
  throw new Error("No dock found");
}

const lessonCtrl = { isAnswered: false, handleContinue: jest.fn() } as never;

describe("BottomDock", () => {
  beforeEach(() => {
    mockBottomInset = 0;
  });

  test.each([
    [undefined, THEME.background],
    ["elevated" as const, THEME.surfaceElevated],
  ])("C1: tone %s picks the background and a hairline border", async (tone, color) => {
    const screen = await render(
      <BottomDock testID="dock" tone={tone}>
        <Text>actie</Text>
      </BottomDock>
    );

    expect(dockStyle(screen)).toMatchObject({
      backgroundColor: color,
      borderTopColor: THEME.border,
      borderTopWidth: StyleSheet.hairlineWidth,
    });
  });

  test.each([
    [undefined, 14],
    [0, 14],
    [4, 14],
    [34, 44],
  ])("C2: bottom inset %s gives %s of bottom padding", async (bottomInset, padding) => {
    const screen = await render(
      <BottomDock testID="dock" bottomInset={bottomInset}>
        <Text>actie</Text>
      </BottomDock>
    );

    expect(dockStyle(screen).paddingBottom).toBe(padding);
  });

  test("C3: centers its children in the shared content column", async () => {
    const screen = await render(
      <BottomDock>
        <View testID="child" />
      </BottomDock>
    );

    const column = screen.getByTestId("child").parent;
    expect(StyleSheet.flatten(column?.props.style)).toMatchObject({
      maxWidth: 640,
      alignSelf: "center",
      width: "100%",
    });
  });

  test("C4: the comprehension and lesson docks only pad an inset they are given", async () => {
    mockBottomInset = 34;
    const comprehension = await render(
      <StoryComprehensionView
        questions={[
          {
            id: "q",
            promptNl: "Vraag",
            optionsNl: ["ja", "nee"],
            correctOptionNl: "ja",
            explanationNl: "uitleg",
          },
        ]}
        questionIndex={0}
        answersByQuestionId={{ q: "ja" }}
        onSelectAnswer={jest.fn()}
        onAdvance={jest.fn()}
        onReturnToStory={jest.fn()}
      />
    );
    expect(
      dockStyleAround(comprehension.getByRole("button", { name: "Afronden" })).paddingBottom
    ).toBe(14);

    const lesson = await render(
      <LessonFooterBar step={{ type: "intro" } as never} ctrl={lessonCtrl} />
    );
    expect(dockStyleAround(lesson.getByRole("button", { name: "Begrepen" })).paddingBottom).toBe(
      14
    );
  });

  test("C5: the lesson dock renders nothing without an action", async () => {
    const screen = await render(
      <LessonFooterBar step={{ type: "audio_only" } as never} ctrl={lessonCtrl} />
    );

    expect(screen.toJSON()).toBeNull();
  });

  test("C6: the writing bar keeps both buttons in one row with their disabled state", async () => {
    const screen = await render(
      <WritingActionBar
        hasInk={false}
        primaryLabel="Controleer"
        primaryDisabled
        primaryTone="primary"
        onReset={jest.fn()}
        onPrimaryPress={jest.fn()}
      />
    );
    const reset = screen.getByLabelText("Wissen");
    const primary = screen.getByRole("button", { name: "Controleer" });

    expect(reset.props.accessibilityState.disabled).toBe(true);
    expect(primary.props.accessibilityState.disabled).toBe(true);
    expect(reset.parent).toBe(primary.parent);
    expect(StyleSheet.flatten(reset.parent?.props.style).flexDirection).toBe("row");
  });

  test("C7: the reading audio bar stays clear of the navigation bar", async () => {
    mockBottomInset = 34;
    const screen = await render(
      <ReadingAudioBar
        activeParagraphIndex={0}
        totalParagraphs={3}
        hasPrevAudio={false}
        hasNextAudio
        isPlaying={false}
        isPaused={false}
        isLoading={false}
        playbackRate={1}
        onTogglePlay={jest.fn()}
        onPrevAudio={jest.fn()}
        onNextAudio={jest.fn()}
        onToggleSpeed={jest.fn()}
      />
    );

    expect(dockStyleAround(screen.getByLabelText("Speel audio af")).paddingBottom).toBe(44);
  });
});
