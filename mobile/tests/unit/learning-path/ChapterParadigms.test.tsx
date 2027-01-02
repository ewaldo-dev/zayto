import { fireEvent, render } from "@testing-library/react-native";
import type { ChapterParadigm } from "../../../src/core/db/repositories";
import {
  ChapterParadigmsRow,
  ChapterParadigmsSheet,
} from "../../../src/features/learning-path/components/ChapterParadigms";

jest.mock("../../../src/core/db/repositories", () => ({}));
jest.mock("react-native-safe-area-context", () => ({
  ...jest.requireActual("react-native-safe-area-context"),
  SafeAreaProvider: ({ children }: { children: React.ReactNode }) => children,
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

const make = (done: boolean[]): ChapterParadigm[] =>
  done.map((isDone, idx) => ({
    id: `par_${idx}`,
    nameNl: `rijtje ${idx}`,
    tense: idx === 0 ? "present" : null,
    isDone,
  }));

test.each([
  ["nothing done", [false], "Extra: 1 rijtje, 0 klaar", null],
  ["one done", [true, false, false], "Extra: 3 rijtjes, 1 klaar", "1 klaar"],
  ["all done", [true, true], "Extra: 2 rijtjes, 2 klaar", null],
])("the row with %s", async (_name, done, label, tag) => {
  const onPress = jest.fn();
  const screen = await render(
    <ChapterParadigmsRow paradigms={make(done)} isChapterPassed={false} onPress={onPress} />
  );
  if (tag) screen.getByText(tag);
  else expect(screen.queryByText(/^\d klaar$/)).toBeNull();
  await fireEvent.press(screen.getByLabelText(label));
  expect(onPress).toHaveBeenCalledTimes(1);
});

test("the sheet says that it is extra, marks what is done, and opens a paradigm", async () => {
  const onOpen = jest.fn();
  const onClose = jest.fn();
  const screen = await render(
    <ChapterParadigmsSheet paradigms={make([true, false])} onClose={onClose} onOpen={onOpen} />
  );
  screen.getByText("Extra oefening. Je hebt ze niet nodig voor de toets.");
  screen.getByText("Tegenwoordige tijd, klaar");
  await fireEvent.press(screen.getByText("rijtje 1"));
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(onOpen).toHaveBeenCalledWith("par_1");
});
