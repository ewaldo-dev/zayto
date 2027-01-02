import React from "react";
import { Alert } from "react-native";
import { Check } from "lucide-react-native";
import {
  triggerNotificationHaptic,
  triggerSelectionHaptic,
} from "../../../core/utils/hapticsUtils";
import { getScriptWording } from "../../../engine/scriptWording";
import { useSuryoyeTheme } from "../../../theme/colors";
import type { LetterStop } from "../engine/scriptStopsModel";
import type { LetterPathHandlers } from "./LearnPathScriptRows";
import { type PathConnectorState, PathStopRow } from "./PathRailNode";
import { PathRow, PathRowTag } from "./PathRow";

interface LetterStopRowProps {
  stop: LetterStop;
  connectors: { topConnector: PathConnectorState; bottomConnector: PathConnectorState };
  handlers: LetterPathHandlers;
}

/** The letters of one chapter in one line. It never holds the next chapter back. */
export const LetterStopRow: React.FC<LetterStopRowProps> = ({ stop, connectors, handlers }) => {
  const theme = useSuryoyeTheme();
  const { state, titleNl, progressNl, nextRound } = stop;
  const isDone = state === "done";

  const handlePress = () => {
    if (isDone || !nextRound) {
      triggerSelectionHaptic();
      handlers.onRepeatLetters(stop);
      return;
    }
    if (state === "later") {
      const { examInSentenceNl } = getScriptWording();
      triggerNotificationHaptic("warning");
      Alert.alert(
        "Eerst andere letters",
        `Leer eerst de letters van de hoofdstukken hiervoor. Lees je al Serto? Doe dan ${examInSentenceNl}.`,
        [
          { text: "Annuleren", style: "cancel" },
          { text: `Naar ${examInSentenceNl}`, onPress: handlers.onOpenPhaseExam },
        ]
      );
      return;
    }
    handlers.onOpenScriptLesson(nextRound.lessonId, nextRound);
  };

  const rail = isDone
    ? ({ variant: "done", ...connectors } as const)
    : state === "later"
      ? ({ variant: "locked", ...connectors } as const)
      : ({ variant: "idle", label: "Aa", compactLabel: true, ...connectors } as const);

  return (
    <PathStopRow rail={rail} compact={isDone}>
      <PathRow
        title={titleNl}
        density={isDone ? "compact" : "default"}
        titleTone={state === "open" ? "primary" : "muted"}
        dimmed={state === "later"}
        accessibilityLabel={
          isDone ? `${titleNl}, klaar. Herhalen` : `${titleNl}. ${progressNl} rondes klaar`
        }
        trailing={
          isDone ? (
            <Check size={14} color={theme.oliveText} />
          ) : state === "open" ? (
            <PathRowTag label={progressNl} tone="primary" />
          ) : undefined
        }
        onPress={handlePress}
      />
    </PathStopRow>
  );
};
