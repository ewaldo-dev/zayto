import React from "react";
import { Check, ChevronRight, Table2 } from "lucide-react-native";
import { OptionSheet, OptionSheetSection, SheetActionRow } from "@suryoye-ui";
import type { ChapterParadigm } from "../../../core/db/repositories";
import { triggerSelectionHaptic } from "../../../core/utils/hapticsUtils";
import { useSuryoyeTheme } from "../../../theme/colors";
import { formatParadigmTenseNl } from "../../paradigms/model/paradigmModel";
import { type PathConnectorState, PathStopRow } from "./PathRailNode";
import { PathRow, PathRowTag } from "./PathRow";

interface ChapterParadigmsRowProps {
  paradigms: readonly ChapterParadigm[];
  isChapterPassed: boolean;
  onPress: () => void;
}

/** The paradigms of one chapter in one line. They are extra and hold nothing back. */
export const ChapterParadigmsRow: React.FC<ChapterParadigmsRowProps> = ({
  paradigms,
  isChapterPassed,
  onPress,
}) => {
  const theme = useSuryoyeTheme();
  const doneCount = paradigms.filter((paradigm) => paradigm.isDone).length;
  const isDone = doneCount === paradigms.length;
  const title = `Extra: ${paradigms.length} ${paradigms.length === 1 ? "rijtje" : "rijtjes"}`;
  const line: PathConnectorState = isChapterPassed ? "completed" : "default";
  const connectors = { topConnector: line, bottomConnector: line };

  return (
    <PathStopRow
      rail={
        isDone
          ? { variant: "done", ...connectors }
          : {
              variant: "idle",
              icon: <Table2 size={13} color={theme.textMuted} />,
              ...connectors,
            }
      }
      compact={isDone}
    >
      <PathRow
        title={title}
        density={isDone ? "compact" : "default"}
        titleTone="muted"
        accessibilityLabel={`${title}, ${doneCount} klaar`}
        trailing={
          isDone ? (
            <Check size={14} color={theme.oliveText} />
          ) : doneCount > 0 ? (
            <PathRowTag label={`${doneCount} klaar`} tone="olive" />
          ) : (
            <ChevronRight size={16} color={theme.textMuted} />
          )
        }
        onPress={() => {
          triggerSelectionHaptic();
          onPress();
        }}
      />
    </PathStopRow>
  );
};

interface ChapterParadigmsSheetProps {
  paradigms: readonly ChapterParadigm[] | null;
  onClose: () => void;
  onOpen: (paradigmId: string) => void;
}

export const ChapterParadigmsSheet: React.FC<ChapterParadigmsSheetProps> = ({
  paradigms,
  onClose,
  onOpen,
}) => {
  const theme = useSuryoyeTheme();
  if (!paradigms) return null;
  return (
    <OptionSheet
      visible
      title="Rijtjes bij dit hoofdstuk"
      hint="Extra oefening. Je hebt ze niet nodig voor de toets."
      onClose={onClose}
    >
      <OptionSheetSection>
        {paradigms.map(({ id, nameNl, tense, isDone }) => {
          const details = [
            formatParadigmTenseNl(tense),
            isDone ? (tense ? "klaar" : "Klaar") : null,
          ].filter(Boolean);
          return (
            <SheetActionRow
              key={id}
              icon={
                isDone ? (
                  <Check size={18} color={theme.oliveText} />
                ) : (
                  <Table2 size={18} color={theme.textMuted} />
                )
              }
              title={nameNl}
              subtitle={details.join(", ") || undefined}
              onPress={() => {
                onClose();
                onOpen(id);
              }}
            />
          );
        })}
      </OptionSheetSection>
    </OptionSheet>
  );
};
