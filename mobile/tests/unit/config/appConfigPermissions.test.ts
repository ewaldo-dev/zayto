import * as fs from "fs";
import * as path from "path";

interface ExpoPluginTupleOptions {
  enableBackgroundPlayback?: boolean;
  enableBackgroundRecording?: boolean;
  microphonePermission?: string | boolean;
}

type ExpoPluginEntry = string | [string, ExpoPluginTupleOptions];

interface AppJsonShape {
  expo?: {
    newArchEnabled?: unknown;
    splash?: unknown;
    android?: {
      permissions?: string[];
      blockedPermissions?: string[];
    };
    plugins?: ExpoPluginEntry[];
  };
}

function readAppJson(): AppJsonShape {
  const appJsonPath = path.resolve(__dirname, "../../../app.json");
  return JSON.parse(fs.readFileSync(appJsonPath, "utf8")) as AppJsonShape;
}

describe("mobile/app.json Android permission and plugin policy", () => {
  it("blocks unused foreground service, activity recognition, and media image permissions", () => {
    const appJson = readAppJson();
    const permissions = appJson.expo?.android?.permissions ?? [];
    const blocked = appJson.expo?.android?.blockedPermissions ?? [];
    const requiredBlocked = [
      "android.permission.ACTIVITY_RECOGNITION",
      "android.permission.FOREGROUND_SERVICE",
      "android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK",
      "android.permission.READ_MEDIA_IMAGES",
    ];

    expect(new Set(permissions).size).toBe(permissions.length);
    expect(new Set(blocked).size).toBe(blocked.length);

    for (const perm of requiredBlocked) {
      expect(blocked).toContain(perm);
      expect(permissions).not.toContain(perm);
    }
  });

  it("configures expo-audio with background playback and recording disabled", () => {
    const appJson = readAppJson();
    const plugins = appJson.expo?.plugins ?? [];
    const audioEntry = plugins.find(
      (entry): entry is [string, ExpoPluginTupleOptions] =>
        Array.isArray(entry) && entry[0] === "expo-audio"
    );

    expect(audioEntry).toBeDefined();
    expect(audioEntry?.[1].enableBackgroundPlayback).toBe(false);
    expect(audioEntry?.[1].enableBackgroundRecording).toBe(false);
    expect(typeof audioEntry?.[1].microphonePermission).toBe("string");
    expect(String(audioEntry?.[1].microphonePermission).trim().length).toBeGreaterThan(0);
  });

  it("omits legacy SDK 58 disallowed top-level expo properties", () => {
    const appJson = readAppJson();
    expect(appJson.expo?.splash).toBeUndefined();
    expect(appJson.expo?.newArchEnabled).toBeUndefined();
  });
});
