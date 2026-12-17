import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const scriptPath = path.resolve(__dirname, "../../../scripts/configure-android-release.mjs");
const scriptUrl = pathToFileURL(scriptPath).href;
const scriptSource = fs.readFileSync(scriptPath, "utf8");

function runInjectReleaseSigningConfig(gradleInput: string): string {
  const runner = `
    import fs from "node:fs";
    import { injectReleaseSigningConfig } from ${JSON.stringify(scriptUrl)};
    const input = fs.readFileSync(0, "utf8");
    process.stdout.write(injectReleaseSigningConfig(input));
  `;
  return execFileSync(process.execPath, ["--input-type=module", "-e", runner], {
    input: gradleInput,
    encoding: "utf8",
    stdio: ["pipe", "pipe", "pipe"],
  });
}
const regexMatch = scriptSource.match(/export const STRICT_SEMVER_RE = (\/.*\/);/);
if (!regexMatch) {
  throw new Error("Could not extract STRICT_SEMVER_RE from configure-android-release.mjs");
}
const STRICT_SEMVER_RE = new RegExp(regexMatch[1].slice(1, -1));

const versionCodeReMatch = scriptSource.match(/export const STRICT_VERSION_CODE_RE = (\/.*\/);/);
if (!versionCodeReMatch) {
  throw new Error("Could not extract STRICT_VERSION_CODE_RE from configure-android-release.mjs");
}
const STRICT_VERSION_CODE_RE = new RegExp(versionCodeReMatch[1].slice(1, -1));

const maxVersionCodeMatch = scriptSource.match(/export const MAX_ANDROID_VERSION_CODE = (\d+);/);
if (!maxVersionCodeMatch) {
  throw new Error("Could not extract MAX_ANDROID_VERSION_CODE from configure-android-release.mjs");
}
const MAX_ANDROID_VERSION_CODE = Number.parseInt(maxVersionCodeMatch[1], 10);

function parseAndValidateReleaseVersion(rawTag: string): string | null {
  const trimmed = rawTag.trim();
  const versionName = trimmed.startsWith("v") ? trimmed.slice(1) : trimmed;
  return STRICT_SEMVER_RE.test(versionName) ? versionName : null;
}

function parseAndValidateVersionCode(rawCode: string): number | null {
  const trimmed = rawCode.trim();
  if (!STRICT_VERSION_CODE_RE.test(trimmed)) {
    return null;
  }
  const parsed = Number.parseInt(trimmed, 10);
  if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > MAX_ANDROID_VERSION_CODE) {
    return null;
  }
  return parsed;
}

describe("configure-android-release.mjs STRICT_SEMVER_RE", () => {
  it("accepts clean semantic versions and prerelease tags", () => {
    expect(parseAndValidateReleaseVersion("v1.0.0")).toBe("1.0.0");
    expect(parseAndValidateReleaseVersion("1.2.3")).toBe("1.2.3");
    expect(parseAndValidateReleaseVersion("v2.4.1-beta.1")).toBe("2.4.1-beta.1");
    expect(parseAndValidateReleaseVersion("v1.0.0-rc.2")).toBe("1.0.0-rc.2");
  });

  it("rejects Groovy injection, quotes, path traversal, and trailing characters", () => {
    expect(parseAndValidateReleaseVersion('v1.0.0"${1+1}"')).toBeNull();
    expect(parseAndValidateReleaseVersion('v1.0.0" // comment')).toBeNull();
    expect(parseAndValidateReleaseVersion("v1.0.0/../../pwn")).toBeNull();
    expect(parseAndValidateReleaseVersion("v1.0.0\\evil")).toBeNull();
    expect(parseAndValidateReleaseVersion("v1.0.0 extra")).toBeNull();
    expect(parseAndValidateReleaseVersion("v1.0.0-")).toBeNull();
    expect(parseAndValidateReleaseVersion("")).toBeNull();
  });
});

describe("configure-android-release.mjs versionCode validation", () => {
  it("accepts positive integers within Google Play limits", () => {
    expect(parseAndValidateVersionCode("1")).toBe(1);
    expect(parseAndValidateVersionCode("1557783")).toBe(1557783);
    expect(parseAndValidateVersionCode("2100000000")).toBe(2100000000);
  });

  it("rejects zero, negative, non-numeric, and out-of-range values", () => {
    expect(parseAndValidateVersionCode("0")).toBeNull();
    expect(parseAndValidateVersionCode("-5")).toBeNull();
    expect(parseAndValidateVersionCode("01")).toBeNull();
    expect(parseAndValidateVersionCode("12abc")).toBeNull();
    expect(parseAndValidateVersionCode("")).toBeNull();
    expect(parseAndValidateVersionCode("2100000001")).toBeNull();
    expect(parseAndValidateVersionCode("1797534208000")).toBeNull();
  });
});

const SAMPLE_EXPO_BUILD_GRADLE = `android {
    namespace 'com.zayto.app'
    defaultConfig {
        applicationId 'com.zayto.app'
    }
    signingConfigs {
        debug {
            storeFile file('debug.keystore')
            storePassword 'android'
            keyAlias 'androiddebugkey'
            keyPassword 'android'
        }
    }
    buildTypes {
        debug {
            signingConfig signingConfigs.debug
        }
        release {
            // Caution! In production, you need to generate your own keystore file.
            // signingConfig signingConfigs.debug
            signingConfig signingConfigs.debug
            shrinkResources false
            minifyEnabled false
            ndk {
                debugSymbolLevel 'FULL'
            }
        }
    }
}
`;

describe("configure-android-release.mjs injectReleaseSigningConfig", () => {
  it("injects signingConfigs.release and switches only buildTypes.release", () => {
    const result = runInjectReleaseSigningConfig(SAMPLE_EXPO_BUILD_GRADLE);

    expect(result).toContain('storeFile file(System.getenv("ANDROID_KEYSTORE_PATH"))');

    const debugBlockMatch = result.match(/buildTypes\s*\{\s*debug\s*\{([\s\S]*?)\}/);
    expect(debugBlockMatch).not.toBeNull();
    expect(debugBlockMatch?.[1]).toContain("signingConfig signingConfigs.debug");
    expect(debugBlockMatch?.[1]).not.toContain("signingConfig signingConfigs.release");

    const releaseBlockMatch = result.match(/buildTypes\s*\{[\s\S]*?release\s*\{([\s\S]*?)\n\s*\}/);
    expect(releaseBlockMatch).not.toBeNull();
    expect(releaseBlockMatch?.[1]).toMatch(/^[ \t]*signingConfig\s+signingConfigs\.release\b/m);
    expect(releaseBlockMatch?.[1]).not.toMatch(/^[ \t]*signingConfig\s+signingConfigs\.debug\b/m);
  });

  it("is idempotent when called twice", () => {
    const once = runInjectReleaseSigningConfig(SAMPLE_EXPO_BUILD_GRADLE);
    const twice = runInjectReleaseSigningConfig(once);
    expect(twice).toBe(once);
  });

  it("ignores comments and strings containing braces or block names", () => {
    const trickyGradle = `android {
    // signingConfigs { fake }
    /* buildTypes { release { signingConfig signingConfigs.debug } } */
    defaultConfig {
        resValue "string", "note", "release { signingConfig signingConfigs.debug }"
    }
    signingConfigs {
        debug {
            storeFile file('debug.keystore')
        }
    }
    buildTypes {
        debug {
            signingConfig signingConfigs.debug
        }
        release {
            // signingConfig signingConfigs.debug
            signingConfig signingConfigs.debug
        }
    }
}
`;
    const result = runInjectReleaseSigningConfig(trickyGradle);
    expect(result).toContain(
      'resValue "string", "note", "release { signingConfig signingConfigs.debug }"'
    );
    expect(result).toMatch(/buildTypes\s*\{\s*debug\s*\{\s*signingConfig signingConfigs\.debug/);
    expect(result).toMatch(
      /release\s*\{\s*\/\/ signingConfig signingConfigs\.debug\s*\n\s*signingConfig signingConfigs\.release/
    );
  });

  it("throws when signingConfigs or buildTypes.release is missing", () => {
    expect(() =>
      runInjectReleaseSigningConfig(
        "android { buildTypes { release { signingConfig signingConfigs.debug } } }"
      )
    ).toThrow();
    expect(() =>
      runInjectReleaseSigningConfig(
        "android { signingConfigs { debug {} } buildTypes { debug {} } }"
      )
    ).toThrow();
  });
});
