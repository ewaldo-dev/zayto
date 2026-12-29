import fs from "fs";
import os from "os";
import path from "path";

type AndroidManifestMod = (modConfig: {
  modResults: {
    manifest: {
      $?: Record<string, string>;
      application?: { $?: Record<string, string> }[];
    };
  };
}) => unknown;

type DangerousMod = (modConfig: {
  modRequest: { platformProjectRoot: string };
}) => Promise<unknown>;

type AppDelegateMod = (modConfig: {
  modResults: { language: string; contents: string };
}) => unknown;

let capturedManifestMod: AndroidManifestMod | null = null;
let capturedDangerousMod: DangerousMod | null = null;
let capturedAppDelegateMod: AppDelegateMod | null = null;

jest.mock("expo/config-plugins", () => ({
  withAndroidManifest: (config: unknown, callback: AndroidManifestMod) => {
    capturedManifestMod = callback;
    return config;
  },
  withDangerousMod: (config: unknown, [_platform, callback]: [string, DangerousMod]) => {
    capturedDangerousMod = callback;
    return config;
  },
  withAppDelegate: (config: unknown, callback: AppDelegateMod) => {
    capturedAppDelegateMod = callback;
    return config;
  },
}));

// eslint-disable-next-line @typescript-eslint/no-require-imports
const withProgressBackup = require("../../../plugins/withProgressBackup") as {
  (config: Record<string, unknown>): Record<string, unknown>;
  mergeToolsReplace: (existing?: string) => string;
  injectIosBackupExclusion: (contents: string) => string;
};

const EXPO_SDK_58_APP_DELEGATE_SWIFT = `import Expo
import React
import ReactAppDependencyProvider

@UIApplicationMain
public class AppDelegate: ExpoAppDelegate {
  public override func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    return super.application(application, didFinishLaunchingWithOptions: launchOptions)
  }
}
`;

describe("withProgressBackup Expo config plugin", () => {
  beforeEach(() => {
    capturedManifestMod = null;
    capturedDangerousMod = null;
    capturedAppDelegateMod = null;
  });

  it("is registered in mobile/app.json expo.plugins", () => {
    const appJsonPath = path.resolve(__dirname, "../../../app.json");
    const appJson = JSON.parse(fs.readFileSync(appJsonPath, "utf8")) as {
      expo?: { plugins?: unknown[] };
    };
    expect(appJson.expo?.plugins).toContain("./plugins/withProgressBackup.js");
  });

  it("sets Android backup attributes and merges into an existing tools:replace without spaces", () => {
    withProgressBackup({});
    const modResults: {
      manifest: {
        $: Record<string, string>;
        application: { $: Record<string, string> }[];
      };
    } = {
      manifest: {
        $: {},
        application: [
          {
            $: {
              "tools:replace": "android:appComponentFactory, android:allowBackup",
            },
          },
        ],
      },
    };

    capturedManifestMod?.({ modResults });

    expect(modResults.manifest.$?.["xmlns:tools"]).toBe("http://schemas.android.com/tools");
    const appAttrs = modResults.manifest.application[0].$;
    expect(appAttrs["android:allowBackup"]).toBe("true");
    expect(appAttrs["android:fullBackupContent"]).toBe("@xml/zayto_backup_rules");
    expect(appAttrs["android:dataExtractionRules"]).toBe("@xml/zayto_data_extraction_rules");
    expect(appAttrs["tools:replace"]).toBe(
      "android:appComponentFactory,android:allowBackup,android:fullBackupContent,android:dataExtractionRules"
    );
    expect(appAttrs["tools:replace"]).not.toContain(" ");
  });

  it("writes Android backup XML rules restricting backup strictly to progress_backup/zayto-progress.json", async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "zayto-backup-plugin-"));
    try {
      withProgressBackup({});
      await capturedDangerousMod?.({ modRequest: { platformProjectRoot: tmpDir } });

      const xmlDir = path.join(tmpDir, "app", "src", "main", "res", "xml");
      const fullBackupXml = fs.readFileSync(path.join(xmlDir, "zayto_backup_rules.xml"), "utf8");
      const extractionXml = fs.readFileSync(
        path.join(xmlDir, "zayto_data_extraction_rules.xml"),
        "utf8"
      );

      expect(fullBackupXml).toContain(
        '<include domain="file" path="progress_backup/zayto-progress.json" />'
      );
      expect(extractionXml).toContain("<cloud-backup>");
      expect(extractionXml).toContain("<device-transfer>");
      expect(extractionXml).toContain(
        '<include domain="file" path="progress_backup/zayto-progress.json" />'
      );
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("injects iOS AppDelegate.swift helper creating SQLite and feedback dirs before setting isExcludedFromBackup", () => {
    withProgressBackup({});
    const modResults = {
      language: "swift",
      contents: EXPO_SDK_58_APP_DELEGATE_SWIFT,
    };

    capturedAppDelegateMod?.({ modResults });

    const out = modResults.contents;
    expect(out).toContain("excludeLocalOnlyDirectoriesFromBackup()");
    expect(out).toContain('for dirName in ["SQLite", "feedback", "backup_local"]');
    const createIdx = out.indexOf("createDirectory(at: dirUrl, withIntermediateDirectories: true)");
    const excludeIdx = out.indexOf("values.isExcludedFromBackup = true");
    expect(createIdx).toBeGreaterThan(-1);
    expect(excludeIdx).toBeGreaterThan(createIdx);

    // Idempotency check: running a second time must not duplicate the helper or call.
    const once = out;
    capturedAppDelegateMod?.({ modResults });
    expect(modResults.contents).toBe(once);
  });

  it("appends top-level private extension AppDelegate in multi-class SDK 58 AppDelegate.swift (not inside ReactNativeDelegate)", () => {
    const multiClassSwift = `${EXPO_SDK_58_APP_DELEGATE_SWIFT}
class ReactNativeDelegate: ExpoReactNativeFactoryDelegate {
  override func sourceURL(for bridge: RCTBridge) -> URL? {
    return nil
  }
}
`;
    withProgressBackup({});
    const modResults = { language: "swift", contents: multiClassSwift };

    capturedAppDelegateMod?.({ modResults });

    expect(modResults.contents).toContain("private extension AppDelegate {");
    const reactDelegateIdx = modResults.contents.indexOf("class ReactNativeDelegate:");
    const extensionIdx = modResults.contents.indexOf("private extension AppDelegate {");
    expect(extensionIdx).toBeGreaterThan(reactDelegateIdx);
  });

  it("sets tools:replace cleanly on a fresh AndroidManifest without an existing tools:replace attribute", () => {
    withProgressBackup({});
    const modResults: {
      manifest: {
        $: Record<string, string>;
        application: { $: Record<string, string> }[];
      };
    } = {
      manifest: { $: {}, application: [{ $: {} }] },
    };

    capturedManifestMod?.({ modResults });

    expect(modResults.manifest.application[0].$["tools:replace"]).toBe(
      "android:allowBackup,android:fullBackupContent,android:dataExtractionRules"
    );
  });

  it("leaves non-Swift AppDelegate files untouched", () => {
    withProgressBackup({});
    const original = "// Objective-C AppDelegate\n";
    const modResults = { language: "objc", contents: original };

    capturedAppDelegateMod?.({ modResults });

    expect(modResults.contents).toBe(original);
  });
});
