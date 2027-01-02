import { CurrentPathGate } from "../../features/learning-path/components/CurrentPathGate";
import LessonScreen from "../../features/lesson/LessonScreen";

export default function LessonRoute() {
  return (
    <CurrentPathGate>
      <LessonScreen />
    </CurrentPathGate>
  );
}
