import type { SuryoyeTheme } from "../../../theme/colors";

export type AnswerOptionVisualKind = "neutral" | "selected" | "correct" | "wrong";

export interface AnswerOptionVisualInput {
  isAnswered: boolean;
  isSelected: boolean;
  isCorrect: boolean;
  examMode?: boolean;
  neutralSurface?: "surfaceElevated" | "surface";
  /** Keep `theme.textPrimary` on correct/wrong states (used for large Serto glyph cards). */
  keepNeutralText?: boolean;
}

export interface AnswerOptionVisualState {
  kind: AnswerOptionVisualKind;
  isHighlighted: boolean;
  backgroundColor: string;
  borderColor: string;
  textColor: string;
  iconColor: string | null;
}

/**
 * Computes WCAG-compliant visual tokens for answer option cards across list, grid,
 * story comprehension, and silent speaking-check views.
 *
 * In `examMode`, correctness is never leaked; a selected option renders a neutral
 * active highlight (`kind: "selected"`).
 */
export function getAnswerOptionVisualState(
  theme: SuryoyeTheme,
  {
    isAnswered,
    isSelected,
    isCorrect,
    examMode = false,
    neutralSurface = "surfaceElevated",
    keepNeutralText = false,
  }: AnswerOptionVisualInput
): AnswerOptionVisualState {
  if (examMode) {
    if (isSelected) {
      return {
        kind: "selected",
        isHighlighted: true,
        backgroundColor: theme.primarySoft,
        borderColor: theme.primary,
        textColor: keepNeutralText ? theme.textPrimary : theme.primaryText,
        iconColor: null,
      };
    }
    return {
      kind: "neutral",
      isHighlighted: false,
      backgroundColor: theme[neutralSurface],
      borderColor: theme.border,
      textColor: theme.textPrimary,
      iconColor: null,
    };
  }

  if (isAnswered) {
    if (isCorrect) {
      return {
        kind: "correct",
        isHighlighted: true,
        backgroundColor: theme.oliveSoft,
        borderColor: theme.olive,
        textColor: keepNeutralText ? theme.textPrimary : theme.oliveText,
        iconColor: theme.oliveText,
      };
    }
    if (isSelected) {
      return {
        kind: "wrong",
        isHighlighted: true,
        backgroundColor: theme.primarySoft,
        borderColor: theme.error,
        textColor: keepNeutralText ? theme.textPrimary : theme.errorText,
        iconColor: theme.errorText,
      };
    }
  }

  return {
    kind: "neutral",
    isHighlighted: false,
    backgroundColor: theme[neutralSurface],
    borderColor: theme.border,
    textColor: theme.textPrimary,
    iconColor: null,
  };
}
