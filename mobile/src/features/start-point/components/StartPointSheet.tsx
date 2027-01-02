import { OptionSheet, OptionSheetSection, SheetOptionRow } from "@suryoye-ui";
import type { LearningStartPoint } from "../../../engine/startPointModel";
import { buildStartPointOptions } from "../model/startPointOptions";

interface StartPointSheetProps {
  visible: boolean;
  startPoint: LearningStartPoint;
  onSelect: (phase: number) => void;
  onClose: () => void;
}

export function StartPointSheet({ visible, startPoint, onSelect, onClose }: StartPointSheetProps) {
  return (
    <OptionSheet
      visible={visible}
      title="Waar wil je beginnen?"
      hint="Alles vóór je startpunt blijft open. Wat erna komt, speel je stap voor stap vrij. Je voortgang verandert niet."
      onClose={onClose}
    >
      <OptionSheetSection>
        {buildStartPointOptions(startPoint).map(({ phase, titleNl, subtitleNl }) => (
          <SheetOptionRow
            key={phase}
            title={titleNl}
            subtitle={subtitleNl}
            selected={phase === startPoint.phase}
            accessibilityRole="radio"
            onPress={() => onSelect(phase)}
          />
        ))}
      </OptionSheetSection>
    </OptionSheet>
  );
}
