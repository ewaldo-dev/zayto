import ExamEntryScreen from "../../features/exam/ExamEntryScreen";
import { CurrentPathGate } from "../../features/learning-path/components/CurrentPathGate";

export default function ExamRoute() {
  return (
    <CurrentPathGate>
      <ExamEntryScreen />
    </CurrentPathGate>
  );
}
