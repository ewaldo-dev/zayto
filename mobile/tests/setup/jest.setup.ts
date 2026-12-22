import mockReact from "react";
import { View as mockView } from "react-native";

jest.mock("expo-haptics", () => ({
  selectionAsync: jest.fn(),
  impactAsync: jest.fn(),
  notificationAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: "light", Medium: "medium", Heavy: "heavy" },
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
