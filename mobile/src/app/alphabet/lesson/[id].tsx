import { useLocalSearchParams } from "expo-router";
import ScriptLessonScreen from "../../../features/alphabet/ScriptLessonScreen";

export default function ScriptLessonRoute() {
  const { id, mode, examKey, itemId } = useLocalSearchParams<{
    id?: string;
    mode?: string;
    examKey?: string;
    itemId?: string;
  }>();
  return <ScriptLessonScreen key={`${id ?? ""}:${mode ?? ""}:${examKey ?? ""}:${itemId ?? ""}`} />;
}
