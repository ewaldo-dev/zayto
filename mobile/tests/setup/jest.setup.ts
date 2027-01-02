import mockReact from "react";
import { Text as mockText, View as mockView } from "react-native";

jest.mock("expo-haptics", () => ({
  selectionAsync: jest.fn(),
  impactAsync: jest.fn(),
  notificationAsync: jest.fn(),
  performAndroidHapticsAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: "light", Medium: "medium", Heavy: "heavy", Soft: "soft" },
  AndroidHaptics: {
    Clock_Tick: "clock-tick",
    Context_Click: "context-click",
    Confirm: "confirm",
  },
  NotificationFeedbackType: {
    Success: "success",
    Warning: "warning",
    Error: "error",
  },
}));

jest.mock("expo-audio", () => ({
  createAudioPlayer: jest.fn(() => ({
    play: jest.fn(),
    pause: jest.fn(),
    remove: jest.fn(),
    setPlaybackRate: jest.fn(),
    addListener: jest.fn(() => ({ remove: jest.fn() })),
  })),
  setAudioModeAsync: jest.fn(),
  requestRecordingPermissionsAsync: jest.fn(async () => ({ granted: true })),
  useAudioRecorder: jest.fn(() => ({
    prepareToRecordAsync: jest.fn(),
    record: jest.fn(),
    stop: jest.fn(),
    uri: null,
  })),
  RecordingPresets: { HIGH_QUALITY: {} },
}));

jest.mock("@react-native-community/netinfo", () => ({
  fetch: jest.fn(async () => ({ isConnected: true, isInternetReachable: true })),
  addEventListener: jest.fn(() => jest.fn()),
}));

jest.mock("@sentry/react-native", () => ({
  init: jest.fn(),
  wrap: jest.fn((Comp) => Comp),
  addBreadcrumb: jest.fn(),
  withScope: jest.fn((cb) =>
    cb({
      setTag: jest.fn(),
      setContext: jest.fn(),
      clearBreadcrumbs: jest.fn(),
      addEventProcessor: jest.fn(),
    })
  ),
  captureFeedback: jest.fn(),
  flush: jest.fn(async () => true),
}));

jest.mock("expo-screen-capture", () => ({
  addScreenshotListener: jest.fn(() => ({ remove: jest.fn() })),
}));

jest.mock("expo-sensors", () => ({
  Accelerometer: {
    setUpdateInterval: jest.fn(),
    addListener: jest.fn(() => ({ remove: jest.fn() })),
  },
}));

jest.mock("react-native-view-shot", () => ({
  captureRef: jest.fn(async () => null),
}));

jest.mock("expo-blur", () => ({
  BlurView: ({ children, ...props }: { children?: mockReact.ReactNode; [key: string]: unknown }) =>
    mockReact.createElement(mockView, props, children),
}));

jest.mock("expo-web-browser", () => ({
  openBrowserAsync: jest.fn(async () => ({ type: "opened" })),
  WebBrowserPresentationStyle: {
    PAGE_SHEET: "pageSheet",
  },
}));

jest.mock("expo-notifications", () => ({
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(async () => null),
  getNotificationChannelAsync: jest.fn(async () => null),
  getPermissionsAsync: jest.fn(async () => ({ granted: false, canAskAgain: true })),
  requestPermissionsAsync: jest.fn(async () => ({ granted: false, canAskAgain: false })),
  getAllScheduledNotificationsAsync: jest.fn(async () => []),
  cancelScheduledNotificationAsync: jest.fn(async () => undefined),
  scheduleNotificationAsync: jest.fn(async () => "id"),
  getPresentedNotificationsAsync: jest.fn(async () => []),
  dismissNotificationAsync: jest.fn(async () => undefined),
  addNotificationResponseReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  getLastNotificationResponse: jest.fn(() => null),
  clearLastNotificationResponse: jest.fn(),
  DEFAULT_ACTION_IDENTIFIER: "default",
  AndroidImportance: { NONE: 2, DEFAULT: 5 },
  IosAuthorizationStatus: { AUTHORIZED: 2, PROVISIONAL: 3 },
  SchedulableTriggerInputTypes: { DATE: "date" },
}));

jest.mock("expo-store-review", () => ({
  isAvailableAsync: jest.fn(async () => false),
  hasAction: jest.fn(async () => false),
  requestReview: jest.fn(async () => undefined),
}));

jest.mock("react-native-worklets", () => ({
  scheduleOnRN: jest.fn((fn: (...args: unknown[]) => void, ...args: unknown[]) => fn(...args)),
}));

jest.mock("react-native-reanimated", () => {
  const mockStepped = () => jest.requireActual<typeof import("./steppedClock")>("./steppedClock");
  const Animated = {
    View: mockView,
    Text: mockText,
    createAnimatedComponent: (Comp: unknown) => Comp,
  };
  const layoutAnimation = {
    duration: () => layoutAnimation,
    delay: () => layoutAnimation,
    easing: () => layoutAnimation,
  };
  return {
    __esModule: true,
    default: Animated,
    FadeIn: layoutAnimation,
    FadeInLeft: layoutAnimation,
    FadeInRight: layoutAnimation,
    FadeOut: layoutAnimation,
    LinearTransition: layoutAnimation,
    Easing: {
      linear: (t: number) => t,
      cubic: (t: number) => t,
      ease: (t: number) => t,
      in: (fn: (t: number) => number) => fn,
      out: (fn: (t: number) => number) => fn,
      inOut: (fn: (t: number) => number) => fn,
    },
    useReducedMotion: jest.fn(() => false),
    useSharedValue: <T>(initial: T) => {
      const ref = mockReact.useRef<{ value: T; get: () => T; set: (next: T) => void } | null>(null);
      if (!ref.current) {
        const sv = {
          value: initial,
          get: () => sv.value,
          set: (next: T) => {
            if (!mockStepped().startSteppedTiming(sv, next)) sv.value = next;
          },
        };
        ref.current = sv;
      }
      return ref.current;
    },
    useDerivedValue: <T>(fn: () => T) => ({ value: fn() }),
    useAnimatedStyle: (fn: () => Record<string, unknown>) => fn(),
    useAnimatedProps: (fn: () => Record<string, unknown>) => fn(),
    useAnimatedReaction: (
      prepare: () => unknown,
      react: (current: unknown, previous: unknown) => void
    ) => {
      const ref = mockReact.useRef({ prepare, react, previous: null as unknown });
      mockReact.useEffect(() => {
        Object.assign(ref.current, { prepare, react });
      });
      mockReact.useEffect(() => mockStepped().registerReaction(ref.current), []);
    },
    cancelAnimation: jest.fn(),
    withDelay: (_delay: number, value: unknown) => value,
    withTiming: jest.fn(<T>(toValue: T) => toValue),
    withSpring: jest.fn(<T>(toValue: T) => toValue),
    withSequence: <T>(...values: T[]) => values[values.length - 1],
    withRepeat: <T>(value: T) => value,
  };
});

jest.mock("react-native-keyboard-controller", () => ({
  KeyboardProvider: ({ children }: { children?: mockReact.ReactNode }) =>
    mockReact.createElement(mockReact.Fragment, null, children),
  useReanimatedKeyboardAnimation: jest.fn(() => ({
    height: { value: 0 },
    progress: { value: 0 },
  })),
  useKeyboardHandler: jest.fn(),
  useKeyboardState: jest.fn((selector?: (s: { height: number; isVisible: boolean }) => unknown) => {
    const state = { height: 0, isVisible: false };
    return selector ? selector(state) : state;
  }),
  KeyboardController: {
    dismiss: jest.fn(async () => undefined),
    isVisible: jest.fn(() => false),
  },
  KeyboardEvents: {
    addListener: jest.fn(() => ({ remove: jest.fn() })),
  },
}));

jest.mock("react-native-svg", () => {
  const SvgMock = ({
    children,
    ...props
  }: {
    children?: mockReact.ReactNode;
    [key: string]: unknown;
  }) => mockReact.createElement(mockView, props, children);

  return {
    __esModule: true,
    default: SvgMock,
    Svg: SvgMock,
    Circle: SvgMock,
    G: SvgMock,
    Path: SvgMock,
    Polygon: SvgMock,
    Rect: SvgMock,
    Ellipse: SvgMock,
    Line: SvgMock,
    Defs: SvgMock,
    LinearGradient: SvgMock,
    RadialGradient: SvgMock,
    Stop: SvgMock,
    Mask: SvgMock,
    // The label goes into a prop, so it does not show up as a second on-screen text.
    Text: ({ children, ...props }: { children?: mockReact.ReactNode; [key: string]: unknown }) => {
      const viewProps: Record<string, unknown> = { ...props, svgText: children };
      return mockReact.createElement(mockView, viewProps);
    },
  };
});

jest.mock("lucide-react-native", () => {
  const iconStubCache = new Map<string, () => null>();
  return new Proxy(
    { __esModule: true },
    {
      get: (_target, prop) => {
        if (prop === "__esModule") return true;
        if (
          prop === "then" ||
          prop === "default" ||
          prop === "$$typeof" ||
          typeof prop === "symbol"
        ) {
          return undefined;
        }
        let stub = iconStubCache.get(prop);
        if (!stub) {
          stub = () => null;
          iconStubCache.set(prop, stub);
        }
        return stub;
      },
    }
  );
});
