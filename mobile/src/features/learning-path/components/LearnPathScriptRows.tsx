import React from "react";
import { Alert, LayoutChangeEvent, StyleSheet, Text } from "react-native";
import { Award, ChevronRight, Lock } from "lucide-react-native";
import { NavRowCard } from "@suryoye-ui";
import {
  triggerNotificationHaptic,
  triggerSelectionHaptic,
} from "../../../core/utils/hapticsUtils";
import { getScriptWording } from "../../../engine/scriptWording";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";
import {
  ScriptLessonId,
  ScriptLessonStatusItem,
  ScriptPhaseSummary,
} from "../../alphabet/engine/scriptCurriculum";
import type { ScriptRoundDefinition } from "../../alphabet/engine/scriptRounds";
import type { LetterStop, ScriptStops } from "../engine/scriptStopsModel";
import { LetterStopRow } from "./LetterStopRow";
import { ActivePathCard } from "./ActivePathCard";
import {
  buildPhaseExamActiveCardModel,
  buildScriptLessonActiveCardModel,
} from "./activePathCardModel";
import { PathConnectorState, PathRailNodeProps, PathStopRow } from "./PathRailNode";
import { PathRow, PathRowTag } from "./PathRow";

export interface ScriptPathHandlers {
  onOpenScriptLesson: (lessonId: ScriptLessonId, round?: ScriptRoundDefinition) => void;
  onOpenCompletedLesson: (item: ScriptLessonStatusItem) => void;
  onOpenPhaseExam: () => void;
  onOpenRemediation: () => void;
}

/** Between the chapters, where the letters of a chapter are one line. */
export interface LetterPathHandlers extends ScriptPathHandlers {
  onRepeatLetters: (stop: LetterStop) => void;
}

interface ScriptLessonPathRowProps {
  item: ScriptLessonStatusItem;
  isActive: boolean;
  connectors: { topConnector: PathConnectorState; bottomConnector: PathConnectorState };
  handlers: ScriptPathHandlers;
  onLayout?: (event: LayoutChangeEvent) => void;
}

export const ScriptLessonPathRow: React.FC<ScriptLessonPathRowProps> = ({
  item,
  isActive,
  connectors,
  handlers,
  onLayout,
}) => {
  const theme = useSuryoyeTheme();
  const wording = getScriptWording();
  const { lesson, isLocked, bestScore } = item;
  const isPassed = item.state === "completed";
  const label = `S${lesson.order}`;

  const rail: PathRailNodeProps = isActive
    ? { variant: "active", tone: "primary", label, compactLabel: true, ...connectors }
    : isPassed
      ? { variant: "done", ...connectors }
      : isLocked
        ? { variant: "locked", ...connectors }
        : { variant: "idle", label, compactLabel: true, ...connectors };

  const handlePress = () => {
    if (isLocked) {
      triggerNotificationHaptic("warning");
      Alert.alert(
        "Les vergrendeld",
        `Rond eerst de vorige schriftles af. Lees je al Serto? Doe dan ${wording.examInSentenceNl}.`,
        [
          { text: "Annuleren", style: "cancel" },
          { text: `Naar ${wording.examInSentenceNl}`, onPress: handlers.onOpenPhaseExam },
        ]
      );
      return;
    }
    if (isPassed) {
      triggerSelectionHaptic();
      handlers.onOpenCompletedLesson(item);
      return;
    }
    handlers.onOpenScriptLesson(lesson.id);
  };

  const trailing = isPassed ? (
    <PathRowTag label={`${bestScore ?? 100}%`} tone="olive" />
  ) : isLocked ? undefined : bestScore !== null ? (
    <PathRowTag label={`${bestScore}%`} tone="primary" />
  ) : (
    <ChevronRight size={16} color={theme.textMuted} />
  );

  return (
    <PathStopRow rail={rail} onLayout={isActive ? onLayout : undefined}>
      {isActive ? (
        <ActivePathCard
          model={buildScriptLessonActiveCardModel({
            order: lesson.order,
            dashboardTitleNl: lesson.dashboardTitleNl,
            roundMetaNl: lesson.roundMetaNl,
            sertoPreview: lesson.sertoPreview,
          })}
          onPress={handlePress}
        />
      ) : (
        <PathRow
          title={lesson.dashboardTitleNl}
          subtitle={lesson.roundMetaNl}
          titleTone={isLocked ? "muted" : isPassed ? "secondary" : "primary"}
          dimmed={isLocked}
          trailing={trailing}
          onPress={handlePress}
        />
      )}
    </PathStopRow>
  );
};

interface ScriptExamPathRowProps {
  summary: ScriptPhaseSummary;
  isActive: boolean;
  connectors: { topConnector: PathConnectorState; bottomConnector: PathConnectorState };
  handlers: ScriptPathHandlers;
  onLayout?: (event: LayoutChangeEvent) => void;
}

export const ScriptExamPathRow: React.FC<ScriptExamPathRowProps> = ({
  summary,
  isActive,
  connectors,
  handlers,
  onLayout,
}) => {
  const theme = useSuryoyeTheme();
  const { phaseExamNeedsRemediation: needsRemediation, phaseExamPassed } = summary;
  const isEarly = isEarlyScriptExam(summary);

  const rail: PathRailNodeProps = isActive
    ? {
        variant: "active",
        tone: needsRemediation ? "terracotta" : "saffron",
        icon: needsRemediation ? (
          <Lock size={12} color={theme.onTerracotta} />
        ) : (
          <Award size={13} color={theme.onSaffron} />
        ),
        ...connectors,
      }
    : phaseExamPassed
      ? { variant: "done", icon: <Award size={11} color={theme.onOlive} />, ...connectors }
      : summary.isPhaseExamReady
        ? { variant: "examReady", icon: <Award size={13} color={theme.onSaffron} />, ...connectors }
        : { variant: "idle", icon: <Award size={13} color={theme.textMuted} />, ...connectors };

  const trailing = phaseExamPassed ? (
    <PathRowTag label={`${summary.phaseExamBestScore ?? 100}%`} tone="olive" />
  ) : needsRemediation ? (
    <PathRowTag label="Fouten" tone="terracotta" />
  ) : isEarly ? undefined : (
    <PathRowTag label="Start" tone="primary" />
  );

  const handlePress = needsRemediation ? handlers.onOpenRemediation : handlers.onOpenPhaseExam;

  return (
    // The key builds the row again when it becomes active: on web, a layout handler that is added
    // later is never called, and the jump pill would keep pointing at the previous step.
    <PathStopRow
      key={isActive ? "active" : "idle"}
      rail={rail}
      onLayout={isActive ? onLayout : undefined}
    >
      {isActive ? (
        <ActivePathCard
          model={buildPhaseExamActiveCardModel({
            displayPhaseNum: 1,
            phaseTitle: "Het schrift",
            needsRemediation,
            isScriptPhase: true,
          })}
          onPress={handlePress}
        />
      ) : (
        <PathRow
          title={getScriptWording().examTitleNl}
          subtitle={isEarly ? "Eerder doen" : undefined}
          titleTone={phaseExamPassed ? "olive" : "primary"}
          trailing={trailing}
          onPress={handlePress}
        />
      )}
    </PathStopRow>
  );
};

/** With script lessons left the exam is open, but not the step that the app recommends. */
export function isEarlyScriptExam(summary: ScriptPhaseSummary): boolean {
  return summary.isPhaseExamEarly && !summary.phaseExamNeedsRemediation;
}

/** The way around the script lessons for a learner who already reads Serto. */
export const ScriptEarlyExamNote: React.FC<{ onPress: () => void }> = ({ onPress }) => {
  const theme = useSuryoyeTheme();
  return (
    <NavRowCard onPress={onPress}>
      <Text style={[styles.noteText, { color: theme.textSecondary }]}>
        Lees je al Serto?{" "}
        <Text style={[styles.noteLink, { color: theme.primaryText }]}>
          Doe {getScriptWording().examInSentenceNl}
        </Text>
      </Text>
    </NavRowCard>
  );
};

/**
 * Draws what stands after a chapter: its letters and extra paradigms, and the script exam.
 * The last argument measures the active card, so that the list can scroll to it.
 */
export type RenderChapterExtras = (
  chapter: { id: string; orderIndex: number },
  isChapterPassed: boolean,
  onMeasureActive: (event: LayoutChangeEvent) => void
) => React.ReactNode;

interface ScriptStopsAfterChapterProps {
  orderIndex: number;
  /** The line runs on past a script stop, which never holds the next chapter back. */
  isChapterPassed: boolean;
  stops: ScriptStops;
  summary: ScriptPhaseSummary;
  handlers: LetterPathHandlers;
  /** A half done script exam is the active card. The letters never are: they stand beside. */
  isExamActive: boolean;
  onMeasureActive?: (event: LayoutChangeEvent) => void;
  /** Other extras of the chapter, between its letters and the script exam. */
  children?: React.ReactNode;
}

/** The script steps that belong after one chapter, on the same line as the chapters. */
export const ScriptStopsAfterChapter: React.FC<ScriptStopsAfterChapterProps> = ({
  orderIndex,
  isChapterPassed,
  stops,
  summary,
  handlers,
  isExamActive,
  onMeasureActive,
  children,
}) => {
  const line: PathConnectorState = isChapterPassed ? "completed" : "default";
  const connectors = { topConnector: line, bottomConnector: line };
  const letters = stops.lettersAfter(orderIndex);
  return (
    <>
      {letters && <LetterStopRow stop={letters} connectors={connectors} handlers={handlers} />}
      {children}
      {stops.hasExamAfter(orderIndex) && (
        <ScriptExamPathRow
          summary={summary}
          isActive={isExamActive}
          connectors={connectors}
          handlers={handlers}
          onLayout={onMeasureActive}
        />
      )}
    </>
  );
};

const styles = StyleSheet.create({
  noteText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    lineHeight: 17,
  },
  noteLink: { fontFamily: SURAYT_FONTS.latinBold },
});
