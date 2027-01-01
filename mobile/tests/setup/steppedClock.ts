/**
 * Lets a test play a Reanimated clock frame by frame. Off by default: `withTiming` then jumps to
 * its target. Call `installSteppedClock()` before the render and `uninstallSteppedClock()` after.
 */
import { cancelAnimation, withTiming } from "react-native-reanimated";

interface SteppedTiming {
  isSteppedTiming: true;
  to: number;
  duration: number;
}

interface SharedNumber {
  value: unknown;
}

interface Running {
  from: number;
  to: number;
  duration: number;
  elapsed: number;
}

interface Reaction {
  prepare: () => unknown;
  react: (current: unknown, previous: unknown) => void;
  previous: unknown;
}

const running = new Map<SharedNumber, Running>();
const reactions = new Set<Reaction>();

function isSteppedTiming(next: unknown): next is SteppedTiming {
  return typeof next === "object" && next !== null && "isSteppedTiming" in next;
}

/** Used by the shared value mock. Returns true when the value now moves on its own. */
export function startSteppedTiming(target: SharedNumber, next: unknown): boolean {
  running.delete(target);
  if (!isSteppedTiming(next)) return false;
  const { to, duration } = next;
  running.set(target, { from: Number(target.value), to, duration, elapsed: 0 });
  return true;
}

function runReaction(reaction: Reaction): void {
  const current = reaction.prepare();
  if (reaction.previous !== null && Object.is(current, reaction.previous)) return;
  const previous = reaction.previous;
  reaction.previous = current;
  reaction.react(current, previous);
}

/** Used by the `useAnimatedReaction` mock. Like the real one, it first runs without a previous. */
export function registerReaction(reaction: Reaction): () => void {
  reactions.add(reaction);
  runReaction(reaction);
  return () => reactions.delete(reaction);
}

/** Moves every running clock on by `ms`, one frame at a time. */
export function advanceSteppedClock(ms: number, frameMs = 16): void {
  for (let passed = 0; passed < ms; ) {
    const step = Math.min(frameMs, ms - passed);
    passed += step;
    for (const [target, timing] of [...running]) {
      timing.elapsed += step;
      const progress = Math.min(1, timing.elapsed / timing.duration);
      target.value = timing.from + (timing.to - timing.from) * progress;
      if (progress === 1) running.delete(target);
    }
    for (const reaction of [...reactions]) runReaction(reaction);
  }
}

export function installSteppedClock(): void {
  running.clear();
  jest
    .mocked(withTiming)
    .mockImplementation(((to: number, config?: { duration?: number }) => ({
      isSteppedTiming: true,
      to,
      duration: config?.duration ?? 300,
    })) as never);
  jest.mocked(cancelAnimation).mockImplementation((target) => {
    running.delete(target as SharedNumber);
  });
}

export function uninstallSteppedClock(): void {
  running.clear();
  jest.mocked(withTiming).mockImplementation(((to: unknown) => to) as never);
  jest.mocked(cancelAnimation).mockImplementation(() => undefined);
}
