import { act, renderHook } from "@testing-library/react-native";
import { useOpenOnce } from "../../../src/hooks/useOpenOnce";

let mockFocus: () => void | (() => void);
let mockBlur: void | (() => void);
jest.mock("expo-router", () => ({
  useFocusEffect: (effect: () => void | (() => void)) => {
    const { useEffect } = jest.requireActual<typeof import("react")>("react");
    useEffect(() => {
      mockFocus = effect;
      mockBlur = effect();
      return () => mockBlur?.();
    }, [effect]);
  },
}));

const open = jest.fn();

async function setup() {
  const hook = await renderHook(() => useOpenOnce());
  const tap = () => act(async () => hook.result.current(open));
  return { ...hook, tap };
}

beforeEach(() => {
  jest.useFakeTimers();
  open.mockReset();
});

afterEach(() => jest.useRealTimers());

test("two fast taps open once", async () => {
  const { tap } = await setup();
  await tap();
  await tap();
  expect(open).toHaveBeenCalledTimes(1);
});

test("the lock opens again when the screen is back", async () => {
  const { tap } = await setup();
  await tap();
  await act(async () => mockBlur?.());
  await act(async () => jest.advanceTimersByTime(5000));
  await tap();
  expect(open).toHaveBeenCalledTimes(1);
  await act(async () => {
    mockBlur = mockFocus();
  });
  await tap();
  expect(open).toHaveBeenCalledTimes(2);
});

test("a throwing handler frees the lock and keeps its error", async () => {
  const { result, tap } = await setup();
  const failing = () => {
    throw new Error("no route");
  };
  expect(() => result.current(failing)).toThrow("no route");
  await tap();
  expect(open).toHaveBeenCalledTimes(1);
});

test("without navigation the lock opens after a second", async () => {
  const { tap } = await setup();
  await tap();
  await act(async () => jest.advanceTimersByTime(999));
  await tap();
  expect(open).toHaveBeenCalledTimes(1);
  await act(async () => jest.advanceTimersByTime(1));
  await tap();
  expect(open).toHaveBeenCalledTimes(2);
});

test.each(["blur", "unmount"])("stops its safety timer on %s", async (how) => {
  const setSpy = jest.spyOn(global, "setTimeout");
  const clearSpy = jest.spyOn(global, "clearTimeout");
  const { tap, unmount } = await setup();
  await tap();
  const call = setSpy.mock.calls.findIndex(([, delay]) => delay === 1000);
  const safetyTimer = setSpy.mock.results[call].value;
  clearSpy.mockClear();
  await act(async () => (how === "blur" ? mockBlur?.() : unmount()));
  expect(clearSpy).toHaveBeenCalledWith(safetyTimer);
});
