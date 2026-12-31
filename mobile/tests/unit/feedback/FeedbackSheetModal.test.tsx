import { Keyboard, type StyleProp, StyleSheet, type ViewStyle } from "react-native";
import { act, fireEvent, render, within } from "@testing-library/react-native";
import { FeedbackSheetModal } from "../../../src/features/feedback/components/FeedbackSheetModal";
import { useAppStore } from "../../../src/store/useAppStore";
import { buildSuryoyeTheme } from "../../../src/theme/colors";
import { RADII } from "../../../src/theme/tokens";

jest.mock("lucide-react-native", () => ({
  AlertTriangle: () => null,
  CheckCircle2: () => null,
  ChevronDown: () => null,
  CloudUpload: () => null,
  History: () => null,
  Send: () => null,
  X: () => null,
}));

jest.mock("react-native-safe-area-context", () => ({
  SafeAreaInsetsContext: jest.requireActual("react").createContext(null),
  SafeAreaProvider: ({ children }: { children?: React.ReactNode }) => children,
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

let mockKeyboardHeight = 0;
jest.mock("../../../src/hooks/useKeyboardHeight", () => ({
  useKeyboardHeight: () => ({
    isKeyboardVisible: mockKeyboardHeight > 0,
    keyboardHeightSv: { value: mockKeyboardHeight },
    onContainerLayout: jest.fn(),
    containerRef: { current: null },
    rootRef: { current: null },
  }),
}));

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
    mockKeyboardHeight = 0;
    jest.clearAllMocks();
  });

  afterEach(async () => {
    await act(async () => {
      useAppStore.setState({ themeMode: "light" });
    });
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

  test("keeps the draft after a failed save and clears it for a new session", async () => {
    const dismissSpy = jest.spyOn(Keyboard, "dismiss").mockImplementation(() => {});
    const onSubmit = jest.fn();
    const props = { ...baseProps, screenshotUri: "file:///tmp/shot.jpg", onSubmit };
    const placeholder = "Vertel kort wat er niet klopt of beter kan";
    const { getByLabelText, getByPlaceholderText, getByText, queryByPlaceholderText, rerender } =
      await render(<FeedbackSheetModal {...props} />);

    await fireEvent.press(getByText("Taal of vertaling"));
    await fireEvent.changeText(getByPlaceholderText(placeholder), "Belangrijk bericht");
    await fireEvent.press(getByLabelText("Screenshot meesturen"));
    await fireEvent.press(getByLabelText("Laatste schermen en acties meesturen"));
    await fireEvent.press(getByText("Verstuur feedback"));
    expect(dismissSpy).toHaveBeenCalled();

    await rerender(
      <FeedbackSheetModal {...props} submitResult={{ id: "local_error", delivery: "error" }} />
    );
    expect(queryByPlaceholderText(placeholder)).toBeNull();

    await rerender(<FeedbackSheetModal {...props} submitResult={null} />);
    expect(getByPlaceholderText(placeholder).props.value).toBe("Belangrijk bericht");
    await fireEvent.press(getByText("Verstuur feedback"));
    expect(onSubmit).toHaveBeenLastCalledWith({
      category: "language",
      message: "Belangrijk bericht",
      includeScreenshot: false,
      includeActivityTrail: true,
    });

    await rerender(<FeedbackSheetModal {...props} sessionKey={2} submitResult={null} />);
    expect(getByPlaceholderText(placeholder).props.value).toBe("");
    dismissSpy.mockRestore();
  });

  test.each(["light", "dark"] as const)(
    "uses the accessible off-track token on both switches (%s mode)",
    async (mode) => {
      useAppStore.setState({ themeMode: mode });
      const theme = buildSuryoyeTheme(mode);
      const { toJSON } = await render(
        <FeedbackSheetModal {...baseProps} screenshotUri="file:///tmp/shot.jpg" />
      );
      const tracks: unknown[] = [];
      const visit = (node: unknown): void => {
        if (Array.isArray(node)) return node.forEach(visit);
        if (typeof node !== "object" || node === null) return;
        const { type, props, children } = node as {
          type: string;
          props: Record<string, unknown>;
          children: unknown;
        };
        if (type === "RCTSwitch") tracks.push(props.tintColor);
        visit(children);
      };
      visit(toJSON());
      expect(tracks).toEqual([theme.switchTrackOff, theme.switchTrackOff]);
    }
  );

  test("blocks both choices while sending and lines up their text columns", async () => {
    const onSubmit = jest.fn();
    const props = { ...baseProps, screenshotUri: "file:///tmp/shot.jpg", onSubmit };
    const { getAllByRole, getByPlaceholderText, getByText, rerender } = await render(
      <FeedbackSheetModal {...props} submitting />
    );
    for (const row of getAllByRole("switch")) {
      expect(row.props.accessibilityState).toMatchObject({ disabled: true });
      const iconBox = row.children[0] as { children: { props: { style?: unknown } }[] };
      expect(StyleSheet.flatten(iconBox.children[0].props.style as never)).toMatchObject({
        width: 44,
      });
      await fireEvent.press(row);
    }

    await rerender(<FeedbackSheetModal {...props} />);
    await fireEvent.changeText(
      getByPlaceholderText("Vertel kort wat er niet klopt of beter kan"),
      "Bericht"
    );
    await fireEvent.press(getByText("Verstuur feedback"));
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ includeScreenshot: true, includeActivityTrail: false })
    );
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

  test.each(["light", "dark"] as const)(
    "uses a single rounded multiline TextInput with constant 1.5px border and oliveText focus color (%s mode)",
    async (mode) => {
      useAppStore.setState({ themeMode: mode });
      const theme = buildSuryoyeTheme(mode);
      const { getByPlaceholderText } = await render(<FeedbackSheetModal {...baseProps} />);

      const input = getByPlaceholderText("Vertel kort wat er niet klopt of beter kan");
      expect(input.props.underlineColorAndroid).toBe("transparent");

      const getInputStyle = () =>
        StyleSheet.flatten(input.props.style) as {
          borderRadius?: number;
          borderWidth?: number;
          borderColor?: string;
        };

      expect(getInputStyle().borderRadius).toBe(RADII.inner);
      expect(getInputStyle().borderWidth).toBe(1.5);
      expect(getInputStyle().borderColor).toBe(theme.inputBorder);

      await fireEvent(input, "focus");
      expect(getInputStyle().borderWidth).toBe(1.5);
      expect(getInputStyle().borderColor).toBe(theme.oliveText);

      // No translucent outer focus-ring wrapper around the TextInput.
      const parentStyle = StyleSheet.flatten(input.parent?.props.style) as {
        backgroundColor?: string;
        padding?: number;
      };
      expect(parentStyle?.backgroundColor).toBeUndefined();
      expect(parentStyle?.padding).toBeUndefined();
    }
  );

  test("uses BottomSheet with translucent Android bars, non-scrolling multiline TextInput, and blocks dismissal while submitting", async () => {
    const onClose = jest.fn();
    const { getByTestId, getByPlaceholderText, getAllByLabelText } = await render(
      <FeedbackSheetModal {...baseProps} submitting onClose={onClose} />
    );

    const modal = getByTestId("feedback-sheet-modal");
    expect(modal.props.statusBarTranslucent).toBe(true);
    expect(modal.props.navigationBarTranslucent).toBe(true);
    expect(modal.props.animationType).toBe("fade");

    const input = getByPlaceholderText("Vertel kort wat er niet klopt of beter kan");
    expect(input.props.scrollEnabled).toBe(false);

    modal.props.onRequestClose();
    for (const btn of getAllByLabelText("Sluit feedbackvenster")) {
      await fireEvent.press(btn);
    }
    expect(onClose).not.toHaveBeenCalled();
  });

  test("uses the full height above the keyboard and keeps the screenshot row scrollable", async () => {
    mockKeyboardHeight = 300;
    const { getByTestId } = await render(
      <FeedbackSheetModal {...baseProps} screenshotUri="file:///tmp/shot.jpg" />
    );
    const rootView = getByTestId("feedback-sheet-modal").children[0] as unknown as {
      children: { props: { style: StyleProp<ViewStyle> } }[];
    };
    expect(StyleSheet.flatten(rootView.children[1].props.style)).toMatchObject({
      maxHeight: "100%",
      paddingHorizontal: 20,
      paddingBottom: 300,
    });
    const body = within(getByTestId("feedback-sheet-modal-scroll"));
    expect(body.getByLabelText("Screenshot meesturen")).toBeTruthy();
    expect(body.getByText("Verstuur feedback")).toBeTruthy();
  });

  test("renders FeedbackConfirmationView inside the scrollable BottomSheet modal", async () => {
    const { getByTestId, getByText } = await render(
      <FeedbackSheetModal {...baseProps} submitResult={{ id: "fb_ok", delivery: "sent" }} />
    );

    expect(getByText("Bedankt voor je feedback")).toBeTruthy();
    const body = within(getByTestId("feedback-sheet-modal-scroll"));
    expect(body.getByText("Bedankt voor je feedback")).toBeTruthy();
  });
});
