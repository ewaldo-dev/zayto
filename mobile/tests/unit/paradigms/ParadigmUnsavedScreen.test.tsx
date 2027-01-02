import { fireEvent, render } from "@testing-library/react-native";
import ParadigmPracticeScreen from "../../../src/features/paradigms/ParadigmPracticeScreen";

const mockRetrySave = jest.fn();
const mockBack = jest.fn();

jest.mock("expo-router", () => ({
  useLocalSearchParams: () => ({ id: "par_hond" }),
  useRouter: () => ({ back: mockBack, replace: mockBack, canGoBack: () => true }),
}));
jest.mock("react-native-safe-area-context", () => ({
  SafeAreaView: jest.requireActual("react-native").View,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaInsetsContext: { Consumer: ({ children }: any) => children({ top: 0, bottom: 0 }) },
}));
jest.mock("../../../src/hooks/useSessionExitGuard", () => ({
  useSessionExitGuard: () => ({ requestExit: jest.fn() }),
}));
jest.mock("../../../src/hooks/useKeyboardHeight", () => ({ useKeyboardHeight: () => ({}) }));
jest.mock("../../../src/features/paradigms/hooks/useParadigmPracticeController", () => ({
  useParadigmPracticeController: () => ({
    plan: { entry: { paradigm: { id: "par_hond" }, forms: [] } },
    state: { phase: "completed" },
    isSaveFailed: true,
    isSaving: false,
    savedResult: null,
    sessionSoFar: null,
    retrySave: mockRetrySave,
  }),
}));

test("a lesson that was not stored offers to try again, and leaves only once", async () => {
  const { getByText, getAllByRole } = await render(<ParadigmPracticeScreen />);
  expect(getByText("Niet opgeslagen")).toBeTruthy();
  await fireEvent.press(getByText("Opnieuw opslaan"));
  expect(mockRetrySave).toHaveBeenCalledTimes(1);

  const buttons = getAllByRole("button");
  const leave = buttons[buttons.length - 1];
  await fireEvent.press(leave);
  await fireEvent.press(leave);
  expect(mockBack).toHaveBeenCalledTimes(1);
});
