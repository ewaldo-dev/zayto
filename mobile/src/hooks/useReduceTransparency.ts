import { useEffect, useState } from "react";
import { AccessibilityInfo, Platform } from "react-native";

type Listener = (value: boolean) => void;

const listeners = new Set<Listener>();
let currentValue = false;
let subscription: { remove?: () => void } | null = null;
let generation = 0;

function notifyAll(nextValue: boolean) {
  currentValue = nextValue;
  for (const listener of listeners) {
    listener(nextValue);
  }
}

function attachSharedSubscription() {
  const token = ++generation;
  AccessibilityInfo.isReduceTransparencyEnabled?.()
    ?.then((value) => {
      if (generation === token && listeners.size > 0) {
        notifyAll(value === true);
      }
    })
    .catch(() => undefined);
  subscription =
    AccessibilityInfo.addEventListener?.("reduceTransparencyChanged", (value) => {
      if (generation === token && listeners.size > 0) {
        notifyAll(value === true);
      }
    }) ?? null;
}

function detachSharedSubscription() {
  generation += 1;
  subscription?.remove?.();
  subscription = null;
  currentValue = false;
}

/**
 * iOS Reduce Transparency accessibility setting, shared across mounted consumers via a
 * ref-counted AccessibilityInfo subscription. Android and web always return false.
 */
export function useReduceTransparency(): boolean {
  const isIos = Platform.OS === "ios";
  const [isReduced, setIsReduced] = useState(() => (isIos ? currentValue : false));

  useEffect(() => {
    if (!isIos) return;
    const listener: Listener = (value) => setIsReduced(value);
    const wasEmpty = listeners.size === 0;
    listeners.add(listener);
    if (wasEmpty) {
      attachSharedSubscription();
    } else {
      setIsReduced(currentValue);
    }

    return () => {
      listeners.delete(listener);
      if (listeners.size === 0) {
        detachSharedSubscription();
      }
    };
  }, [isIos]);

  return isIos ? isReduced : false;
}
