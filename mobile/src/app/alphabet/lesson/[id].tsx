import { useLocalSearchParams } from "expo-router";
import ScriptLessonScreen from "../../../features/alphabet/ScriptLessonScreen";

export default function ScriptLessonRoute() {
  const { id, mode, examKey } = useLocalSearchParams<{
    id?: string;
    mode?: string;
    examKey?: string;
  }>();
  return <ScriptLessonScreen key={`${id ?? ""}:${mode ?? ""}:${examKey ?? ""}`} />;
}
