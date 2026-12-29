import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { CheckCircle2, RotateCcw } from "lucide-react-native";
import type { ExerciseQuestionStatus } from "../../../core/db/repositories";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";

interface ExerciseEvalRowProps {
  status?: ExerciseQuestionStatus;
  onSelect: (nextStatus: ExerciseQuestionStatus) => void;
}

/**
 * Shared self-evaluation row ("Nog oefenen" | "Begrepen") for reading exercises.
 * Each button is an opaque `surface` base with a separate absolute tint layer, so the
 * soft tint always composites over a known background and keeps WCAG AA contrast in
 * dark mode regardless of the parent card surface. Haptics are owned by the parent.
 */
export const ExerciseEvalRow: React.FC<ExerciseEvalRowProps> = ({ status, onSelect }) => {
  const theme = useSuryoyeTheme();
  const isPractice = status === "practice";
  const isUnderstood = status === "understood";

  return (
    <View style={styles.row}>
      <Pressable
        onPress={() => onSelect("practice")}
        accessibilityRole="button"
        accessibilityLabel="Nog oefenen"
        accessibilityState={{ selected: isPractice }}
        style={({ pressed }) => [
          styles.btn,
          {
            backgroundColor: theme.surface,
            borderColor: isPractice ? theme.primaryIndicator : theme.border,
            opacity: pressed ? 0.8 : 1,
          },
        ]}
      >
        {isPractice && (
          <View
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, { backgroundColor: theme.primarySoft }]}
          />
        )}
        <RotateCcw size={14} color={isPractice ? theme.primaryText : theme.textSecondary} />
        <Text
          style={[styles.text, { color: isPractice ? theme.primaryText : theme.textSecondary }]}
        >
          Nog oefenen
        </Text>
      </Pressable>

      <Pressable
        onPress={() => onSelect("understood")}
        accessibilityRole="button"
        accessibilityLabel="Begrepen"
        accessibilityState={{ selected: isUnderstood }}
        style={({ pressed }) => [
          styles.btn,
          {
            backgroundColor: theme.surface,
            borderColor: isUnderstood ? theme.oliveIndicator : theme.border,
            opacity: pressed ? 0.8 : 1,
          },
        ]}
      >
        {isUnderstood && (
          <View
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, { backgroundColor: theme.oliveSoft }]}
          />
        )}
        <CheckCircle2 size={14} color={isUnderstood ? theme.oliveText : theme.textSecondary} />
        <Text
          style={[styles.text, { color: isUnderstood ? theme.oliveText : theme.textSecondary }]}
        >
          Begrepen
        </Text>
      </Pressable>
    </View>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 8 },
  btn: {
    flex: 1,
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 8,
    overflow: "hidden",
  },
  text: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 12.5, flexShrink: 1, textAlign: "center" },
});
