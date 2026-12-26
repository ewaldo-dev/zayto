import { useEffect, useRef, useState } from "react";
import { AppState, Linking, Platform } from "react-native";
import { getRecordingPermissionsAsync, requestRecordingPermissionsAsync } from "expo-audio";

export type MicPermissionState = "unknown" | "granted" | "denied";

export interface MicRequestResult {
  granted: boolean;
  canAskAgain: boolean;
  /** True when the request itself threw (as opposed to the user denying). */
  failed: boolean;
}

interface MicPermissionSnapshot {
  state: MicPermissionState;
  canAskAgain: boolean;
}

function toSnapshot(perm: { granted: boolean; canAskAgain: boolean }): MicPermissionSnapshot {
  if (perm.granted) return { state: "granted", canAskAgain: true };
  if (!perm.canAskAgain) return { state: "denied", canAskAgain: false };
  return { state: "unknown", canAskAgain: true };
}

export interface UseMicPermissionOptions {
  enabled?: boolean;
  /**
   * Called after an AppState foreground re-check completes (e.g. returning from OS settings).
   * `becameGranted` is true only when transitioning from a non-granted state to `"granted"`.
   */
  onForegroundCheck?: (result: { granted: boolean; becameGranted: boolean }) => void;
}

/**
 * Single owner of microphone permission state: initial check, just-in-time request,
 * re-check after returning from OS settings, and opening those settings.
 * Web has no recording flow and always reports "denied" with no way to ask again.
 */
export function useMicPermission(options: UseMicPermissionOptions = {}) {
  const { enabled = true, onForegroundCheck } = options;
  const isWeb = Platform.OS === "web";
  const active = enabled && !isWeb;
  const [snapshot, setSnapshot] = useState<MicPermissionSnapshot>({
    state: isWeb ? "denied" : "unknown",
    canAskAgain: !isWeb,
  });
  const [hasChecked, setHasChecked] = useState(false);
  const snapshotRef = useRef(snapshot);
  const onForegroundCheckRef = useRef(onForegroundCheck);
  const isMountedRef = useRef(true);
  const isRequestingRef = useRef(false);

  useEffect(() => {
    snapshotRef.current = snapshot;
  }, [snapshot]);

  useEffect(() => {
    onForegroundCheckRef.current = onForegroundCheck;
  }, [onForegroundCheck]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!active) return;
    getRecordingPermissionsAsync()
      .then((perm) => {
        if (isMountedRef.current) setSnapshot(toSnapshot(perm));
      })
      .catch(() => {
        // Keep the unknown state if the permission check is unavailable.
      })
      .finally(() => {
        if (isMountedRef.current) setHasChecked(true);
      });
  }, [active]);

  const isGranted = snapshot.state === "granted";
  useEffect(() => {
    if (!active || !hasChecked || isGranted) return;
    const sub = AppState.addEventListener("change", (nextState) => {
      if (nextState !== "active" || isRequestingRef.current) return;
      getRecordingPermissionsAsync()
        .then((perm) => {
          if (!isMountedRef.current) return;
          const prev = snapshotRef.current;
          const next = toSnapshot(perm);
          const resolved: MicPermissionSnapshot =
            next.state === "granted"
              ? next
              : prev.state === "denied"
                ? { ...prev, canAskAgain: perm.canAskAgain }
                : next;
          snapshotRef.current = resolved;
          setSnapshot(resolved);
          const becameGranted = prev.state !== "granted" && resolved.state === "granted";
          onForegroundCheckRef.current?.({
            granted: resolved.state === "granted",
            becameGranted,
          });
        })
        .catch(() => {
          // Keep the current state if the re-check fails.
        });
    });
    return () => sub.remove();
  }, [active, hasChecked, isGranted]);

  const request = async (): Promise<MicRequestResult> => {
    if (!active) return { granted: false, canAskAgain: false, failed: false };
    isRequestingRef.current = true;
    try {
      const perm = await requestRecordingPermissionsAsync();
      if (isMountedRef.current) {
        setSnapshot(
          perm.granted ? toSnapshot(perm) : { state: "denied", canAskAgain: perm.canAskAgain }
        );
      }
      return { granted: perm.granted, canAskAgain: perm.canAskAgain, failed: false };
    } catch {
      const canAskAgain = await getRecordingPermissionsAsync()
        .then((perm) => perm.canAskAgain)
        .catch(() => snapshotRef.current.canAskAgain);
      if (isMountedRef.current) setSnapshot({ state: "denied", canAskAgain });
      return { granted: false, canAskAgain, failed: true };
    } finally {
      isRequestingRef.current = false;
    }
  };

  const openSettings = () => {
    if (isWeb) return;
    void Linking.openSettings().catch(() => {
      // Ignore failures when the OS settings screen cannot be opened.
    });
  };

  return { state: snapshot.state, canAskAgain: snapshot.canAskAgain, request, openSettings };
}
