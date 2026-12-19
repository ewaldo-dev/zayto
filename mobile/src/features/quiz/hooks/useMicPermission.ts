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

/**
 * Single owner of microphone permission state: initial check, just-in-time request,
 * re-check after returning from OS settings, and opening those settings.
 * Web has no recording flow and always reports "denied" with no way to ask again.
 */
export function useMicPermission(options: { enabled?: boolean } = {}) {
  const { enabled = true } = options;
  const isWeb = Platform.OS === "web";
  const active = enabled && !isWeb;
  const [snapshot, setSnapshot] = useState<MicPermissionSnapshot>({
    state: isWeb ? "denied" : "unknown",
    canAskAgain: !isWeb,
  });
  const isMountedRef = useRef(true);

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
      });
  }, [active]);

  const isDenied = snapshot.state === "denied";
  useEffect(() => {
    if (!active || !isDenied) return;
    const sub = AppState.addEventListener("change", (nextState) => {
      if (nextState !== "active") return;
      getRecordingPermissionsAsync()
        .then((perm) => {
          if (!isMountedRef.current) return;
          setSnapshot((prev) => {
            const next = toSnapshot(perm);
            return next.state === "granted" ? next : { ...prev, canAskAgain: perm.canAskAgain };
          });
        })
        .catch(() => {
          // Keep the current state if the re-check fails.
        });
    });
    return () => sub.remove();
  }, [active, isDenied]);

  const request = async (): Promise<MicRequestResult> => {
    if (!active) return { granted: false, canAskAgain: false, failed: false };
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
        .catch(() => snapshot.canAskAgain);
      if (isMountedRef.current) setSnapshot({ state: "denied", canAskAgain });
      return { granted: false, canAskAgain, failed: true };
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
