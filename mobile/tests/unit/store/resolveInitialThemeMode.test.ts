import { resolveInitialThemeMode } from "../../../src/store/useAppStore";

describe("resolveInitialThemeMode", () => {
  test("returns dark in __DEV__ when flag is true, 1, or yes", () => {
    expect(resolveInitialThemeMode("true", true)).toBe("dark");
    expect(resolveInitialThemeMode("TRUE", true)).toBe("dark");
    expect(resolveInitialThemeMode(" 1 ", true)).toBe("dark");
    expect(resolveInitialThemeMode("yes", true)).toBe("dark");
  });

  test("returns light in __DEV__ when flag is unset, false, or unrecognized", () => {
    expect(resolveInitialThemeMode(undefined, true)).toBe("light");
    expect(resolveInitialThemeMode("", true)).toBe("light");
    expect(resolveInitialThemeMode("false", true)).toBe("light");
    expect(resolveInitialThemeMode("0", true)).toBe("light");
    expect(resolveInitialThemeMode("dark", true)).toBe("light");
  });

  test("always returns light when not in __DEV__", () => {
    expect(resolveInitialThemeMode("true", false)).toBe("light");
    expect(resolveInitialThemeMode("1", false)).toBe("light");
    expect(resolveInitialThemeMode("yes", false)).toBe("light");
  });

  test("reads process.env.EXPO_PUBLIC_DEV_DARK_MODE by default", () => {
    const previous = process.env.EXPO_PUBLIC_DEV_DARK_MODE;
    try {
      process.env.EXPO_PUBLIC_DEV_DARK_MODE = "true";
      expect(resolveInitialThemeMode(undefined, true)).toBe("dark");
      delete process.env.EXPO_PUBLIC_DEV_DARK_MODE;
      expect(resolveInitialThemeMode(undefined, true)).toBe("light");
    } finally {
      if (previous === undefined) {
        delete process.env.EXPO_PUBLIC_DEV_DARK_MODE;
      } else {
        process.env.EXPO_PUBLIC_DEV_DARK_MODE = previous;
      }
    }
  });
});
