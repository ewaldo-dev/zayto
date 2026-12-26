import { buildSuryoyeTheme, type ThemeMode } from "../../../src/theme/colors";
import { getAnswerOptionVisualState } from "../../../src/features/quiz/model/answerOptionVisualState";

describe.each<ThemeMode>(["light", "dark"])("getAnswerOptionVisualState (%s)", (mode) => {
  const theme = buildSuryoyeTheme(mode);

  test("returns neutral tokens before answering", () => {
    const state = getAnswerOptionVisualState(theme, {
      isAnswered: false,
      isSelected: false,
      isCorrect: true,
    });
    expect(state).toEqual({
      kind: "neutral",
      isHighlighted: false,
      backgroundColor: theme.surfaceElevated,
      borderColor: theme.border,
      textColor: theme.textPrimary,
      iconColor: null,
    });
  });

  test("supports surface neutral background for nested cards", () => {
    const state = getAnswerOptionVisualState(theme, {
      isAnswered: false,
      isSelected: false,
      isCorrect: false,
      neutralSurface: "surface",
    });
    expect(state.backgroundColor).toBe(theme.surface);
  });

  test("returns correct highlight tokens after answering", () => {
    const state = getAnswerOptionVisualState(theme, {
      isAnswered: true,
      isSelected: false,
      isCorrect: true,
    });
    expect(state).toEqual({
      kind: "correct",
      isHighlighted: true,
      backgroundColor: theme.oliveSoft,
      borderColor: theme.olive,
      textColor: theme.oliveText,
      iconColor: theme.oliveText,
    });
  });

  test("returns wrong highlight tokens for selected incorrect option", () => {
    const state = getAnswerOptionVisualState(theme, {
      isAnswered: true,
      isSelected: true,
      isCorrect: false,
    });
    expect(state).toEqual({
      kind: "wrong",
      isHighlighted: true,
      backgroundColor: theme.primarySoft,
      borderColor: theme.error,
      textColor: theme.errorText,
      iconColor: theme.errorText,
    });
  });

  test("keeps neutral state for unselected incorrect option after answering", () => {
    const state = getAnswerOptionVisualState(theme, {
      isAnswered: true,
      isSelected: false,
      isCorrect: false,
    });
    expect(state.kind).toBe("neutral");
    expect(state.isHighlighted).toBe(false);
    expect(state.iconColor).toBeNull();
  });

  test("keeps textPrimary when keepNeutralText is true", () => {
    const right = getAnswerOptionVisualState(theme, {
      isAnswered: true,
      isSelected: true,
      isCorrect: true,
      keepNeutralText: true,
    });
    const wrong = getAnswerOptionVisualState(theme, {
      isAnswered: true,
      isSelected: true,
      isCorrect: false,
      keepNeutralText: true,
    });
    expect(right.textColor).toBe(theme.textPrimary);
    expect(right.iconColor).toBe(theme.oliveText);
    expect(wrong.textColor).toBe(theme.textPrimary);
    expect(wrong.iconColor).toBe(theme.errorText);
  });

  test("never leaks correctness in examMode and distinguishes selected state", () => {
    const unselectedCorrect = getAnswerOptionVisualState(theme, {
      isAnswered: true,
      isSelected: false,
      isCorrect: true,
      examMode: true,
    });
    expect(unselectedCorrect).toEqual({
      kind: "neutral",
      isHighlighted: false,
      backgroundColor: theme.surfaceElevated,
      borderColor: theme.border,
      textColor: theme.textPrimary,
      iconColor: null,
    });

    const selectedCorrect = getAnswerOptionVisualState(theme, {
      isAnswered: true,
      isSelected: true,
      isCorrect: true,
      examMode: true,
    });
    const selectedWrong = getAnswerOptionVisualState(theme, {
      isAnswered: true,
      isSelected: true,
      isCorrect: false,
      examMode: true,
    });
    expect(selectedCorrect).toEqual({
      kind: "selected",
      isHighlighted: true,
      backgroundColor: theme.primarySoft,
      borderColor: theme.primary,
      textColor: theme.primaryText,
      iconColor: null,
    });
    expect(selectedWrong).toEqual(selectedCorrect);
  });
});
