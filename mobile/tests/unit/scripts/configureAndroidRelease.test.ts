import fs from "node:fs";
import path from "node:path";

const scriptSource = fs.readFileSync(
  path.resolve(__dirname, "../../../scripts/configure-android-release.mjs"),
  "utf8"
);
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
