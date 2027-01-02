import { useLocalSearchParams } from "expo-router";
import ScriptLessonScreen from "../../../features/alphabet/ScriptLessonScreen";

export default function ScriptLessonRoute() {
  const { id, round, mode, examKey, itemId } = useLocalSearchParams<{
    id?: string;
    round?: string;
    mode?: string;
    examKey?: string;
    itemId?: string;
  }>();
  const sessionKey = `${id ?? ""}:${round ?? ""}:${mode ?? ""}:${examKey ?? ""}:${itemId ?? ""}`;
  return <ScriptLessonScreen key={sessionKey} />;
}
