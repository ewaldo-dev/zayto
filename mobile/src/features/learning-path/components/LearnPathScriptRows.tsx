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
import type { ScriptStops } from "../engine/scriptStopsModel";
import { ActivePathCard } from "./ActivePathCard";
import {
  buildPhaseExamActiveCardModel,
  buildScriptLessonActiveCardModel,
} from "./activePathCardModel";
import { PathConnectorState, PathRailNodeProps, PathStopRow } from "./PathRailNode";
import { PathRow, PathRowTag } from "./PathRow";

export interface ScriptPathHandlers {
  onOpenScriptLesson: (lessonId: ScriptLessonId) => void;
  onOpenCompletedLesson: (item: ScriptLessonStatusItem) => void;
  onOpenPhaseExam: () => void;
  onOpenRemediation: () => void;
}

interface ScriptLessonPathRowProps {
  item: ScriptLessonStatusItem;
  /** Names the row a script lesson, and keeps a passed one as quiet as a passed chapter. */
  isBetweenChapters?: boolean;
  isActive: boolean;
  connectors: { topConnector: PathConnectorState; bottomConnector: PathConnectorState };
  handlers: ScriptPathHandlers;
  onLayout?: (event: LayoutChangeEvent) => void;
}

export const ScriptLessonPathRow: React.FC<ScriptLessonPathRowProps> = ({
  item,
  isBetweenChapters = false,
  isActive,
  connectors,
  handlers,
  onLayout,
}) => {
  const theme = useSuryoyeTheme();
  const wording = getScriptWording();
  const { lesson, isLocked, bestScore } = item;
  const isPassed = item.state === "completed";
  const isQuiet = isBetweenChapters && isPassed;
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
    <PathRowTag label={`${bestScore ?? 100}%`} tone="olive" compact={isQuiet} />
  ) : isLocked ? undefined : bestScore !== null ? (
    <PathRowTag label={`${bestScore}%`} tone="primary" />
  ) : (
    <ChevronRight size={16} color={theme.textMuted} />
  );

  return (
    <PathStopRow rail={rail} compact={isQuiet} onLayout={isActive ? onLayout : undefined}>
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
          title={
            isBetweenChapters
              ? `Schriftles ${lesson.order}: ${lesson.dashboardTitleNl}`
              : lesson.dashboardTitleNl
          }
          subtitle={isQuiet ? undefined : lesson.roundMetaNl}
          density={isQuiet ? "compact" : "default"}
          titleTone={isLocked || isQuiet ? "muted" : isPassed ? "secondary" : "primary"}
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

/** The last argument measures the active card, so that the list can scroll to it. */
export type RenderScriptStops = (
  orderIndex: number,
  isChapterPassed: boolean,
  onMeasureActive: (event: LayoutChangeEvent) => void
) => React.ReactNode;

interface ScriptStopsAfterChapterProps {
  orderIndex: number;
  /** The line runs on past a script stop, which never holds the next chapter back. */
  isChapterPassed: boolean;
  stops: ScriptStops;
  summary: ScriptPhaseSummary;
  handlers: ScriptPathHandlers;
  /** A half done script exam is the active card. A script lesson never is: it stands beside. */
  isExamActive: boolean;
  onMeasureActive?: (event: LayoutChangeEvent) => void;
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
}) => {
  const line: PathConnectorState = isChapterPassed ? "completed" : "default";
  const connectors = { topConnector: line, bottomConnector: line };
  return (
    <>
      {stops.lessonsAfter(orderIndex).map((item) => (
        <ScriptLessonPathRow
          key={item.lesson.id}
          item={item}
          isBetweenChapters
          isActive={false}
          connectors={connectors}
          handlers={handlers}
        />
      ))}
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
