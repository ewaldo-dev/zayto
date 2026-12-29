import * as fs from "fs";
import * as path from "path";

interface ExpoPluginTupleOptions {
  enableBackgroundPlayback?: boolean;
  enableBackgroundRecording?: boolean;
  microphonePermission?: string | boolean;
  enableRemoteNotifications?: boolean;
  icon?: string;
}

type ExpoPluginEntry = string | [string, ExpoPluginTupleOptions];

interface AppJsonShape {
  expo?: {
    orientation?: string;
    newArchEnabled?: unknown;
    splash?: unknown;
    ios?: {
      supportsTablet?: boolean;
    };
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
  it("blocks unused foreground service, activity recognition, and media permissions", () => {
    const appJson = readAppJson();
    const permissions = appJson.expo?.android?.permissions ?? [];
    const blocked = appJson.expo?.android?.blockedPermissions ?? [];
    const requiredBlocked = [
      "android.permission.ACTIVITY_RECOGNITION",
      "android.permission.FOREGROUND_SERVICE",
      "android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK",
      "android.permission.READ_EXTERNAL_STORAGE",
      "android.permission.READ_MEDIA_IMAGES",
      "android.permission.READ_MEDIA_VIDEO",
      "android.permission.READ_MEDIA_VISUAL_USER_SELECTED",
      "android.permission.SYSTEM_ALERT_WINDOW",
      "android.permission.WRITE_EXTERNAL_STORAGE",
    ];

    expect(new Set(permissions).size).toBe(permissions.length);
    expect(new Set(blocked).size).toBe(blocked.length);

    for (const perm of requiredBlocked) {
      expect(blocked).toContain(perm);
      expect(permissions).not.toContain(perm);
    }
  });

  it("removes blocked media, storage, and overlay permissions in generated AndroidManifest.xml when present", () => {
    const manifestPath = path.resolve(
      __dirname,
      "../../../android/app/src/main/AndroidManifest.xml"
    );
    if (!fs.existsSync(manifestPath)) {
      return;
    }
    const manifest = fs.readFileSync(manifestPath, "utf8");
    const mustRemoveInManifest = [
      "android.permission.READ_EXTERNAL_STORAGE",
      "android.permission.READ_MEDIA_IMAGES",
      "android.permission.SYSTEM_ALERT_WINDOW",
      "android.permission.WRITE_EXTERNAL_STORAGE",
    ];
    for (const perm of mustRemoveInManifest) {
      const escaped = perm.replaceAll(".", "\\.");
      expect(manifest).toMatch(new RegExp(`android:name="${escaped}"\\s+tools:node="remove"`));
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

  it("allows local reminders to survive a restart without exact alarms, push, or ad IDs", () => {
    const expo = readAppJson().expo;
    const blocked = expo?.android?.blockedPermissions ?? [];
    expect(blocked).not.toContain("android.permission.RECEIVE_BOOT_COMPLETED");
    expect(blocked).not.toContain("android.permission.POST_NOTIFICATIONS");
    expect(blocked).toEqual(
      expect.arrayContaining([
        "android.permission.SCHEDULE_EXACT_ALARM",
        "android.permission.USE_EXACT_ALARM",
        "com.google.android.c2dm.permission.RECEIVE",
        "com.google.android.gms.permission.AD_ID",
        "com.google.android.finsky.permission.BIND_GET_INSTALL_REFERRER_SERVICE",
      ])
    );
    const entry = (expo?.plugins ?? []).find(
      (plugin): plugin is [string, ExpoPluginTupleOptions] =>
        Array.isArray(plugin) && plugin[0] === "expo-notifications"
    );
    expect(entry?.[1].enableRemoteNotifications).toBe(false);
    const icon = fs.readFileSync(path.resolve(__dirname, "../../..", entry?.[1].icon ?? ""));
    expect([icon.readUInt32BE(16), icon.readUInt32BE(20)]).toEqual([96, 96]);
  });

  it("omits legacy SDK 58 disallowed top-level expo properties", () => {
    const appJson = readAppJson();
    expect(appJson.expo?.splash).toBeUndefined();
    expect(appJson.expo?.newArchEnabled).toBeUndefined();
  });

  it("keeps orientation set to default for Android tablet support", () => {
    const appJson = readAppJson();
    expect(appJson.expo?.orientation).toBe("default");
  });

  it("keeps iOS tablet support disabled until the iPad rollout phase", () => {
    const appJson = readAppJson();
    expect(appJson.expo?.ios?.supportsTablet).toBe(false);
  });
});
