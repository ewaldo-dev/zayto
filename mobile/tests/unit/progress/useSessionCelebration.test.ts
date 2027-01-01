import { act, renderHook } from "@testing-library/react-native";
import {
  useExamCelebration,
  useSessionCelebration,
} from "../../../src/features/post-session/hooks/useSessionCelebration";
import { useAppStore } from "../../../src/store/useAppStore";
import { makeStreakMoment } from "../../helpers/streakMomentFixture";

const openLevelUp = (open: boolean) =>
  act(async () => useAppStore.setState({ showLevelUpModal: open }));

describe("useSessionCelebration", () => {
  beforeEach(() => {
    useAppStore.setState({
      showLevelUpModal: false,
      todayXp: 65,
      dailyGoalXp: 60,
      sessionEndSeq: 1,
    });
  });

  test("keeps the outcome of the first render when the store moves on", async () => {
    const { result } = await renderHook(() => useSessionCelebration({ sessionXp: 10 }));
    expect(result.current).toMatchObject({
      olive: { timeline: "leap", playback: "play" },
      fromPct: 92,
    });
    await act(async () => useAppStore.setState({ todayXp: 200, sessionEndSeq: 5 }));
    expect(result.current).toMatchObject({
      olive: { timeline: "leap", playback: "play" },
      fromPct: 92,
    });
  });

  test("rests while a level-up is on top and does not play after it closes", async () => {
    await openLevelUp(true);
    const { result } = await renderHook(() => useSessionCelebration({ sessionXp: 10 }));
    expect(result.current.olive.playback).toBe("still");
    await openLevelUp(false);
    expect(result.current.olive.playback).toBe("still");
  });

  test("rests below the streak screen, which already celebrated the session", async () => {
    useAppStore.setState({ activeStreakMoment: makeStreakMoment() });
    const { result } = await renderHook(() => useSessionCelebration({ sessionXp: 10 }));
    expect(result.current.olive.playback).toBe("still");
    await act(async () => useAppStore.setState({ activeStreakMoment: null }));
    expect(result.current.olive.playback).toBe("still");
  });

  test("stops when a level-up opens later", async () => {
    const { result } = await renderHook(() => useSessionCelebration({ sessionXp: 10 }));
    await openLevelUp(true);
    await openLevelUp(false);
    expect(result.current.olive.playback).toBe("still");
  });
});

test("the exam olive waits for the saved result and for the level-up", async () => {
  useAppStore.setState({ showLevelUpModal: false });
  const { result, rerender } = await renderHook(
    ({ isReady }: { isReady: boolean }) => useExamCelebration(isReady),
    { initialProps: { isReady: false } }
  );
  expect(result.current.playback).toBe("parked");
  await rerender({ isReady: true });
  expect(result.current.playback).toBe("play");
  await openLevelUp(true);
  expect(result.current.playback).toBe("parked");
  await openLevelUp(false);
  expect(result.current.playback).toBe("play");
});
