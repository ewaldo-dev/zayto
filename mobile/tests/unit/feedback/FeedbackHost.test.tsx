import { Text } from "react-native";
import { act, fireEvent, render, waitFor } from "@testing-library/react-native";
import { FeedbackHost } from "../../../src/features/feedback/components/FeedbackHost";
import { useScreenshotFeedbackTrigger } from "../../../src/features/feedback/hooks/useScreenshotFeedbackTrigger";
import { useShakeFeedbackTrigger } from "../../../src/features/feedback/hooks/useShakeFeedbackTrigger";
import { makeStreakMoment } from "../../helpers/streakMomentFixture";
import { useAppStore } from "../../../src/store/useAppStore";

const mockSubmit = jest.fn();
const mockDelete = jest.fn();

jest.mock("lucide-react-native", () => new Proxy({}, { get: () => () => null }));
jest.mock("expo-router", () => ({ usePathname: () => "/learn" }));
jest.mock("react-native-safe-area-context", () => ({
  SafeAreaInsetsContext: jest.requireActual("react").createContext(null),
  SafeAreaProvider: ({ children }: { children?: React.ReactNode }) => children,
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));
jest.mock("react-native-view-shot", () => ({
  captureRef: jest.fn(async () => "file:///tmp/shot.jpg"),
}));
jest.mock("../../../src/core/db/repositories", () => ({
  feedbackRepository: { getContentVersion: () => "7" },
}));
jest.mock("../../../src/features/feedback/engine/feedbackStorage", () => ({
  deleteFeedbackScreenshot: (uri: string | null) => mockDelete(uri),
}));
jest.mock("../../../src/features/feedback/engine/feedbackSyncService", () => ({
  feedbackSyncService: { submit: (input: unknown) => mockSubmit(input) },
}));
jest.mock("../../../src/features/feedback/hooks/useScreenshotFeedbackTrigger", () => ({
  useScreenshotFeedbackTrigger: jest.fn(),
}));
jest.mock("../../../src/features/feedback/components/FeedbackPromptBanner", () => ({
  FeedbackPromptBanner: () => null,
}));
jest.mock("../../../src/features/feedback/hooks/useShakeFeedbackTrigger", () => ({
  useShakeFeedbackTrigger: jest.fn(),
}));

const PLACEHOLDER = "Vertel kort wat er niet klopt of beter kan";

async function openAndFailSubmit() {
  const view = await render(
    <FeedbackHost>
      <Text>App</Text>
    </FeedbackHost>
  );
  await act(async () => {
    const state = useAppStore.getState();
    useAppStore.setState({ feedbackModalRequestSeq: state.feedbackModalRequestSeq + 1 });
  });
  await waitFor(() => expect(view.getByPlaceholderText(PLACEHOLDER)).toBeTruthy());
  await fireEvent.changeText(view.getByPlaceholderText(PLACEHOLDER), "Er gaat iets mis");
  mockSubmit.mockRejectedValueOnce(new Error("disk full"));
  await fireEvent.press(view.getByText("Verstuur feedback"));
  await waitFor(() => expect(view.getByText("Opslaan mislukt")).toBeTruthy());
  return view;
}

test.each([
  [
    "the streak screen",
    { activeStreakMoment: makeStreakMoment() },
    { activeStreakMoment: null },
  ],
  ["a level-up", { showLevelUpModal: true }, { showLevelUpModal: false }],
])("shake and screenshot feedback wait while %s is open", async (_name, open, closed) => {
  useAppStore.setState({ legalAccepted: true, feedbackShakeEnabled: true });
  await render(
    <FeedbackHost>
      <Text>App</Text>
    </FeedbackHost>
  );
  const areAllowed = () => [
    jest.mocked(useShakeFeedbackTrigger).mock.lastCall?.[0],
    jest.mocked(useScreenshotFeedbackTrigger).mock.lastCall?.[0],
  ];
  expect(areAllowed()).toEqual([true, true]);
  await act(async () => useAppStore.setState(open));
  expect(areAllowed()).toEqual([false, false]);
  await act(async () => useAppStore.setState(closed));
  expect(areAllowed()).toEqual([true, true]);
});

describe("FeedbackHost failed submissions", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, "warn").mockImplementation(() => {});
    useAppStore.setState({ legalAccepted: true });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test("retries with the same message and screenshot", async () => {
    const view = await openAndFailSubmit();
    await fireEvent.press(view.getByText("Probeer opnieuw"));
    expect(view.getByPlaceholderText(PLACEHOLDER).props.value).toBe("Er gaat iets mis");

    mockSubmit.mockResolvedValueOnce({ id: "fb_ok", delivery: "sent" });
    await fireEvent.press(view.getByText("Verstuur feedback"));
    await waitFor(() => expect(view.getByText("Bedankt voor je feedback")).toBeTruthy());
    expect(mockSubmit).toHaveBeenLastCalledWith(
      expect.objectContaining({
        message: "Er gaat iets mis",
        includeScreenshot: true,
        tempScreenshotUri: "file:///tmp/shot.jpg",
      })
    );
  });

  test("deletes the temp screenshot when the sheet closes without a new attempt", async () => {
    const view = await openAndFailSubmit();
    await fireEvent.press(view.getByText("Probeer opnieuw"));
    expect(mockDelete).not.toHaveBeenCalled();
    await fireEvent.press(view.getAllByLabelText("Sluit feedbackvenster")[0]);
    expect(mockDelete).toHaveBeenCalledWith("file:///tmp/shot.jpg");
  });
});
