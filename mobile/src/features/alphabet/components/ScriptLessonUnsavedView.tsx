import React, { useEffect } from "react";
import { BackHandler, StyleSheet } from "react-native";
import { ArrowLeft, RotateCcw, TriangleAlert } from "lucide-react-native";
import { ResultHero, ResultSummaryLayout, SuryoyeButton } from "@suryoye-ui";
import { useSuryoyeTheme } from "../../../theme/colors";

interface ScriptLessonUnsavedViewProps {
  isSaving: boolean;
  onRetry: () => void;
  onLeave: () => void;
}

/** Shown in place of the summary when the result of a script lesson could not be stored. */
export function ScriptLessonUnsavedView({
  isSaving,
  onRetry,
  onLeave,
}: ScriptLessonUnsavedViewProps) {
  const theme = useSuryoyeTheme();

  // The hardware back button does what "Terug zonder opslaan" does, and waits for a save.
  useEffect(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      if (!isSaving) onLeave();
      return true;
    });
    return () => subscription.remove();
  }, [isSaving, onLeave]);

  return (
    <ResultSummaryLayout
      hero={
        <ResultHero
          icon={<TriangleAlert size={36} color={theme.saffronText} />}
          title="Niet opgeslagen"
          subtitle="Je resultaat is niet bewaard. Controleer of er ruimte vrij is en probeer het opnieuw."
          tone="saffron"
          size="md"
        />
      }
      actions={
        <>
          <SuryoyeButton
            label="Opnieuw opslaan"
            icon={RotateCcw}
            loading={isSaving}
            onPress={onRetry}
            style={styles.actionBtn}
          />
          <SuryoyeButton
            label="Terug zonder opslaan"
            variant="secondary"
            icon={ArrowLeft}
            disabled={isSaving}
            onPress={onLeave}
            style={styles.actionBtn}
          />
        </>
      }
    />
  );
}

const styles = StyleSheet.create({
  actionBtn: {
    width: "100%",
  },
});
