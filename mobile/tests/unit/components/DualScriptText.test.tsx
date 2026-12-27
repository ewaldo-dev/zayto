import { render } from "@testing-library/react-native";
import { DualScriptText } from "../../../src/components/typography/DualScriptText";
import { LessonIntroCard } from "../../../src/features/lesson/components/LessonIntroCard";
import type { WordRow } from "../../../src/db/schema";
import { useAppStore } from "../../../src/store/useAppStore";

jest.mock("lucide-react-native", () => ({
  Volume2: () => null,
}));

const WORD = {
  id: "w_slomo",
  suraytSerto: "ܫܠܳܡܐ",
  suraytLat: "šlomo",
  translationNl: "hallo",
  pluralLat: null,
} as unknown as WordRow;

describe("global scriptMode preferences", () => {
  beforeEach(() => {
    useAppStore.setState({ scriptMode: "dual" });
  });

  afterEach(() => {
    useAppStore.setState({ scriptMode: "dual" });
  });

  test("global serto_only hides the Latin transliteration", async () => {
    useAppStore.setState({ scriptMode: "serto_only" });
    const { queryByText, getByText } = await render(
      <DualScriptText serto="ܫܠܳܡܐ" latin="šlomo" />
    );

    expect(getByText(/ܫܠܳܡܐ/)).toBeTruthy();
    expect(queryByText("šlomo")).toBeNull();
  });

  test("forceMode wins over the global preference", async () => {
    useAppStore.setState({ scriptMode: "serto_only" });
    const { queryByText, getByText } = await render(
      <DualScriptText serto="ܫܠܳܡܐ" latin="šlomo" forceMode="latin_only" />
    );

    expect(getByText("šlomo")).toBeTruthy();
    expect(queryByText(/ܫܠܳܡܐ/)).toBeNull();
  });

  test("LessonIntroCard keeps the staged reveal in dual and respects latin_only", async () => {
    const hidden = await render(
      <LessonIntroCard word={WORD} showLatin={false} onPlayAudio={jest.fn()} />
    );
    expect(hidden.queryByText("šlomo")).toBeNull();
    await hidden.unmount();

    const staged = await render(
      <LessonIntroCard word={WORD} showLatin onPlayAudio={jest.fn()} />
    );
    expect(staged.getByText("šlomo")).toBeTruthy();
    await staged.unmount();

    useAppStore.setState({ scriptMode: "latin_only" });
    const latinOnly = await render(
      <LessonIntroCard word={WORD} showLatin={false} onPlayAudio={jest.fn()} />
    );
    expect(latinOnly.getByText("šlomo")).toBeTruthy();
    expect(latinOnly.queryByText(/ܫܠܳܡܐ/)).toBeNull();
  });
});
