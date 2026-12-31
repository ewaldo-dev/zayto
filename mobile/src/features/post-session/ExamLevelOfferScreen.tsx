import { ArrowRight, ClipboardCheck } from "lucide-react-native";
import { NoticeBox, ResultHero, ResultSummaryLayout, SuryoyeButton } from "@suryoye-ui";
import { ExamLevelPicker } from "../../components/shell/ExamLevelPicker";
import { EXAM_LEVEL_CHOICE_TITLE_NL, EXAM_LEVEL_HINT_NL } from "../../core/config/examLevelOptions";
import { useSuryoyeTheme } from "../../theme/colors";
import { useExamLevelOfferController } from "./hooks/useExamLevelOfferController";
import { useExamLevelOfferProgress } from "./hooks/useFirstLessonProgress";

/** Full-screen choice of the pass mark (/exam-level-offer), once after the first passed lesson. */
export default function ExamLevelOfferScreen() {
  const theme = useSuryoyeTheme();
  const offer = useExamLevelOfferController();
  const flowProgressPct = useExamLevelOfferProgress();

  return (
    <ResultSummaryLayout
      flowProgressPct={flowProgressPct}
      hero={
        <ResultHero
          icon={<ClipboardCheck size={36} color={theme.saffronText} />}
          title={EXAM_LEVEL_CHOICE_TITLE_NL}
          subtitle={EXAM_LEVEL_HINT_NL}
          tone="saffron"
        />
      }
      progress={
        <>
          <ExamLevelPicker value={offer.examLevel} onChange={offer.setExamLevel} />
          {offer.saveFailed ? (
            <NoticeBox tone="warning" live>
              Je toetsnorm kon niet worden opgeslagen. Probeer het opnieuw.
            </NoticeBox>
          ) : null}
        </>
      }
      actions={
        <>
          <SuryoyeButton
            testID="exam-level-offer-continue"
            label="Doorgaan"
            onPress={offer.confirm}
            haptic="selection"
            trailingIcon={ArrowRight}
          />
          {offer.saveFailed ? (
            <SuryoyeButton
              label="Doorgaan zonder wijziging"
              onPress={offer.leave}
              variant="ghost"
              haptic="selection"
            />
          ) : null}
        </>
      }
    />
  );
}
