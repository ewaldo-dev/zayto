import { OptionSheet, OptionSheetSection, SheetOptionRow } from "@suryoye-ui";
import type { ScriptRoundDefinition } from "../../alphabet/engine/scriptRounds";
import { describeRound } from "../../alphabet/engine/scriptRoundTexts";
import { readRoundSigns } from "../../alphabet/model/roundSigns";
import type { LetterStop } from "../engine/scriptStopsModel";

interface LetterRepeatSheetProps {
  stop: LetterStop | null;
  onClose: () => void;
  onRepeat: (round: ScriptRoundDefinition) => void;
}

/** The finished letter rounds of a chapter, to practise one of them again. */
export function LetterRepeatSheet({ stop, onClose, onRepeat }: LetterRepeatSheetProps) {
  if (!stop) return null;
  return (
    <OptionSheet visible title="Letters herhalen" onClose={onClose}>
      <OptionSheetSection>
        {stop.rounds.map((round) => (
          <SheetOptionRow
            key={round.key}
            title={describeRound(round).repeatNl}
            subtitle={readRoundSigns(round)
              .map((sign) => sign.soundDisplay)
              .join(", ")}
            selected={false}
            onPress={() => {
              onClose();
              onRepeat(round);
            }}
          />
        ))}
      </OptionSheetSection>
    </OptionSheet>
  );
}
