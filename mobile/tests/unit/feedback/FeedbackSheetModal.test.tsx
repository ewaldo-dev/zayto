import { fireEvent, render } from "@testing-library/react-native";
import { FeedbackSheetModal } from "../../../src/features/feedback/components/FeedbackSheetModal";

jest.mock("lucide-react-native", () => ({
  AlertTriangle: () => null,
  CheckCircle2: () => null,
  CloudUpload: () => null,
  History: () => null,
  Send: () => null,
  X: () => null,
}));

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

jest.mock("../../../src/hooks/useKeyboardHeight", () => ({
  useKeyboardHeight: () => ({
    keyboardHeightSv: { value: 0 },
    onContainerLayout: jest.fn(),
    containerRef: { current: null },
    rootRef: { current: null },
  }),
}));

jest.mock("react-native-reanimated", () => {
  const { View } = require("react-native");
  return {
    __esModule: true,
    default: { View },
    useAnimatedStyle: (fn: () => unknown) => fn(),
  };
});

describe("FeedbackSheetModal", () => {
  const baseProps = {
    visible: true,
    sessionKey: 1,
    screenshotUri: null,
    routeLabel: "Les 3",
    submitting: false,
    submitResult: null,
    onClose: jest.fn(),
    onRetryError: jest.fn(),
    onSubmit: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("renders PII and under-16 warning visibly with concise accessibilityHint", async () => {
    const { getByPlaceholderText, getByText } = await render(<FeedbackSheetModal {...baseProps} />);

    expect(
      getByText(
        "Deel geen naam, e-mailadres of andere persoonsgegevens. Ben je jonger dan 16 jaar? Vraag eerst toestemming aan een ouder of verzorger."
      )
    ).toBeTruthy();

    const input = getByPlaceholderText("Vertel kort wat er niet klopt of beter kan");
    expect(input.props.accessibilityHint).toBe("Deel geen persoonsgegevens.");
  });

  test("blocks submission for whitespace-only input and submits trimmed message with trail off by default", async () => {
    const onSubmit = jest.fn();
    const { getByPlaceholderText, getByText } = await render(
      <FeedbackSheetModal {...baseProps} onSubmit={onSubmit} />
    );

    const input = getByPlaceholderText("Vertel kort wat er niet klopt of beter kan");
    await fireEvent.changeText(input, "     ");
    await fireEvent.press(getByText("Verstuur feedback"));
    expect(onSubmit).not.toHaveBeenCalled();

    await fireEvent.press(getByText("Taal of vertaling"));
    await fireEvent.changeText(input, "  Duidelijke vertaling gewenst  ");
    await fireEvent.press(getByText("Verstuur feedback"));

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledWith({
      category: "language",
      message: "Duidelijke vertaling gewenst",
      includeScreenshot: false,
      includeActivityTrail: false,
    });
  });

  test("shows retryable error state when local feedback save fails", async () => {
    const onRetryError = jest.fn();
    const { getByText } = await render(
      <FeedbackSheetModal
        {...baseProps}
        onRetryError={onRetryError}
        submitResult={{ id: "local_error", delivery: "error" }}
      />
    );

    expect(getByText("Opslaan mislukt")).toBeTruthy();
    await fireEvent.press(getByText("Probeer opnieuw"));
    expect(onRetryError).toHaveBeenCalledTimes(1);
  });

  test("shows distinct copy for offline, unconfigured, and missing consent states", async () => {
    const offline = await render(
      <FeedbackSheetModal
        {...baseProps}
        submitResult={{ id: "fb_off", delivery: "queued_offline" }}
      />
    );
    expect(offline.getByText("Feedback opgeslagen")).toBeTruthy();
    expect(
      offline.getByText(
        "Je melding staat veilig opgeslagen en wordt automatisch verstuurd zodra je internet hebt."
      )
    ).toBeTruthy();

    const unconf = await render(
      <FeedbackSheetModal
        {...baseProps}
        submitResult={{ id: "fb_unc", delivery: "queued_unconfigured" }}
      />
    );
    expect(unconf.getByText("Feedback lokaal opgeslagen")).toBeTruthy();
    expect(
      unconf.getByText(
        "Je melding staat lokaal opgeslagen. Verzending naar de server is in deze appversie nog niet ingeschakeld."
      )
    ).toBeTruthy();

    const noConsent = await render(
      <FeedbackSheetModal
        {...baseProps}
        submitResult={{ id: "fb_nc", delivery: "queued_no_consent" }}
      />
    );
    expect(noConsent.getByText("Feedback wacht op akkoord")).toBeTruthy();
    expect(
      noConsent.getByText(
        "Accepteer eerst de privacyverklaring en voorwaarden om je melding te kunnen versturen."
      )
    ).toBeTruthy();
  });
});
