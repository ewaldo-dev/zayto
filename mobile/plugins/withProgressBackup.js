const fs = require("fs");
const path = require("path");
const { withAndroidManifest, withAppDelegate, withDangerousMod } = require("expo/config-plugins");

const BACKUP_FILE_RELATIVE_PATH = "progress_backup/zayto-progress.json";
const BACKUP_RULES_NAME = "zayto_backup_rules";
const DATA_EXTRACTION_RULES_NAME = "zayto_data_extraction_rules";
const TOOLS_REPLACE_TOKENS = [
  "android:allowBackup",
  "android:fullBackupContent",
  "android:dataExtractionRules",
];

const BACKUP_RULES_XML = `<?xml version="1.0" encoding="utf-8"?>
<full-backup-content>
  <include domain="file" path="${BACKUP_FILE_RELATIVE_PATH}" />
</full-backup-content>
`;

const DATA_EXTRACTION_RULES_XML = `<?xml version="1.0" encoding="utf-8"?>
<data-extraction-rules>
  <cloud-backup>
    <include domain="file" path="${BACKUP_FILE_RELATIVE_PATH}" />
  </cloud-backup>
  <device-transfer>
    <include domain="file" path="${BACKUP_FILE_RELATIVE_PATH}" />
  </device-transfer>
</data-extraction-rules>
`;

const IOS_HELPER_MARKER = "excludeLocalOnlyDirectoriesFromBackup";
const IOS_HELPER_EXTENSION = `
private extension AppDelegate {
  // iOS iCloud Backup excludes only these known local-only directories under Documents/.
  // Keep new local-only files in Caches/ or add their folder here so they never upload.
  func excludeLocalOnlyDirectoriesFromBackup() {
    let fileManager = FileManager.default
    guard let documentsUrl = fileManager.urls(for: .documentDirectory, in: .userDomainMask).first else {
      return
    }
    for dirName in ["SQLite", "feedback", "backup_local"] {
      var dirUrl = documentsUrl.appendingPathComponent(dirName, isDirectory: true)
      do {
        try fileManager.createDirectory(at: dirUrl, withIntermediateDirectories: true)
        var values = URLResourceValues()
        values.isExcludedFromBackup = true
        try dirUrl.setResourceValues(values)
      } catch {
        // Non-fatal: avoid blocking app launch if filesystem attributes cannot be updated.
      }
    }
  }
}
`;

/**
 * Merges required attribute tokens into an existing Android `tools:replace` attribute
 * using strict comma separation (no spaces) so Android Manifest Merger never fails.
 */
function mergeToolsReplace(existingValue) {
  const existingTokens =
    typeof existingValue === "string"
      ? existingValue
          .split(",")
          .map((token) => token.trim())
          .filter(Boolean)
      : [];
  const merged = [...existingTokens];
  for (const token of TOOLS_REPLACE_TOKENS) {
    if (!merged.includes(token)) {
      merged.push(token);
    }
  }
  return merged.join(",");
}

/**
 * Injects the iCloud exclusion helper into Expo SDK 58's Swift `AppDelegate.swift`.
 * Safe no-op when already present or when AppDelegate is non-Swift.
 */
function injectIosBackupExclusion(contents) {
  if (typeof contents !== "string" || contents.includes(IOS_HELPER_MARKER)) {
    return contents;
  }

  const returnAnchor =
    "return super.application(application, didFinishLaunchingWithOptions: launchOptions)";
  if (!contents.includes(returnAnchor)) {
    return contents;
  }

  const updated = contents.replace(
    returnAnchor,
    `excludeLocalOnlyDirectoriesFromBackup()\n    ${returnAnchor}`
  );

  return `${updated.trimEnd()}\n${IOS_HELPER_EXTENSION}`;
}

/**
 * Expo config plugin configuring privacy-minimized OS backups on Android and iOS:
 * - Android: enables Auto Backup restricted strictly to `files/progress_backup/zayto-progress.json`.
 * - iOS: creates and excludes `Documents/SQLite`, `Documents/feedback`, and
 *   `Documents/backup_local` from iCloud Backup at launch so only `Documents/progress_backup/zayto-progress.json` is eligible for iCloud.
 */
function withProgressBackup(config) {
  config = withAndroidManifest(config, (modConfig) => {
    const manifest = modConfig.modResults.manifest;
    manifest.$ = manifest.$ || {};
    if (!manifest.$["xmlns:tools"]) {
      manifest.$["xmlns:tools"] = "http://schemas.android.com/tools";
    }

    const application = manifest.application && manifest.application[0];
    if (application) {
      application.$ = application.$ || {};
      application.$["android:allowBackup"] = "true";
      application.$["android:fullBackupContent"] = `@xml/${BACKUP_RULES_NAME}`;
      application.$["android:dataExtractionRules"] = `@xml/${DATA_EXTRACTION_RULES_NAME}`;
      application.$["tools:replace"] = mergeToolsReplace(application.$["tools:replace"]);
    }

    return modConfig;
  });

  config = withDangerousMod(config, [
    "android",
    async (modConfig) => {
      const xmlDir = path.join(
        modConfig.modRequest.platformProjectRoot,
        "app",
        "src",
        "main",
        "res",
        "xml"
      );
      fs.mkdirSync(xmlDir, { recursive: true });
      fs.writeFileSync(path.join(xmlDir, `${BACKUP_RULES_NAME}.xml`), BACKUP_RULES_XML, "utf8");
      fs.writeFileSync(
        path.join(xmlDir, `${DATA_EXTRACTION_RULES_NAME}.xml`),
        DATA_EXTRACTION_RULES_XML,
        "utf8"
      );
      return modConfig;
    },
  ]);

  config = withAppDelegate(config, (modConfig) => {
    if (modConfig.modResults && modConfig.modResults.language === "swift") {
      modConfig.modResults.contents = injectIosBackupExclusion(modConfig.modResults.contents);
    }
    return modConfig;
  });

  return config;
}

withProgressBackup.BACKUP_RULES_XML = BACKUP_RULES_XML;
withProgressBackup.DATA_EXTRACTION_RULES_XML = DATA_EXTRACTION_RULES_XML;
withProgressBackup.mergeToolsReplace = mergeToolsReplace;
withProgressBackup.injectIosBackupExclusion = injectIosBackupExclusion;

module.exports = withProgressBackup;
