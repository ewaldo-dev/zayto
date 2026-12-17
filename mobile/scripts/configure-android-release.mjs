import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Configures Android version metadata (pre-prebuild) and release signing (post-prebuild)
 * for CI/CD standalone offline builds without committing native android/ files.
 *
 * Usage:
 *   node scripts/configure-android-release.mjs --sync-version
 *   node scripts/configure-android-release.mjs --inject-signing
 */
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const mobileRoot = path.resolve(__dirname, "..");

export const STRICT_SEMVER_RE = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z]+(?:\.[0-9A-Za-z]+)*)?$/;
export const STRICT_VERSION_CODE_RE = /^[1-9]\d*$/;
export const MAX_ANDROID_VERSION_CODE = 2100000000;

/**
 * Parses and strictly validates an Android versionCode against Google Play limits.
 */
export function parseAndValidateVersionCode(rawCode) {
  if (typeof rawCode !== "string") {
    return null;
  }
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

/**
 * Parses and strictly validates a release version tag (e.g. "v1.2.3" or "1.2.3-beta.1").
 * Rejects trailing characters, quotes, shell/Groovy metacharacters, and path separators.
 */
export function parseAndValidateReleaseVersion(rawTag) {
  if (typeof rawTag !== "string") {
    return null;
  }
  const trimmed = rawTag.trim();
  const versionName = trimmed.startsWith("v") ? trimmed.slice(1) : trimmed;
  if (!STRICT_SEMVER_RE.test(versionName)) {
    return null;
  }
  return versionName;
}

const RELEASE_SIGNING_BLOCK = `        release {
            storeFile file(System.getenv("ANDROID_KEYSTORE_PATH"))
            storePassword System.getenv("ANDROID_KEYSTORE_PASSWORD")
            keyAlias System.getenv("ANDROID_KEY_ALIAS")
            keyPassword System.getenv("ANDROID_KEY_PASSWORD")
        }`;

function isIdentChar(ch) {
  return ch !== undefined && /[A-Za-z0-9_$]/.test(ch);
}

function skipNonCode(source, index, endIndex) {
  const ch = source[index];
  const next = source[index + 1];

  if (ch === "/" && next === "/") {
    let i = index + 2;
    while (i < endIndex && source[i] !== "\n") {
      i += 1;
    }
    return i;
  }

  if (ch === "/" && next === "*") {
    let i = index + 2;
    while (i + 1 < endIndex && !(source[i] === "*" && source[i + 1] === "/")) {
      i += 1;
    }
    return Math.min(i + 2, endIndex);
  }

  if (ch === "'" || ch === '"') {
    const quote = ch;
    let i = index + 1;
    while (i < endIndex) {
      if (source[i] === "\\") {
        i += 2;
        continue;
      }
      if (source[i] === quote) {
        return i + 1;
      }
      i += 1;
    }
    return endIndex;
  }

  return index;
}

/**
 * Finds a Gradle block `<blockName> { ... }` at depth 0 within [startIndex, endIndex),
 * ignoring comments, string literals, and nested blocks.
 */
export function findNamedBlock(source, blockName, startIndex = 0, endIndex = source.length) {
  let depth = 0;
  let i = startIndex;

  while (i < endIndex) {
    const skipped = skipNonCode(source, i, endIndex);
    if (skipped !== i) {
      i = skipped;
      continue;
    }

    const ch = source[i];
    if (ch === "{") {
      depth += 1;
      i += 1;
      continue;
    }
    if (ch === "}") {
      depth = Math.max(0, depth - 1);
      i += 1;
      continue;
    }

    if (
      depth === 0 &&
      source.startsWith(blockName, i) &&
      !isIdentChar(source[i - 1]) &&
      !isIdentChar(source[i + blockName.length])
    ) {
      let j = i + blockName.length;
      while (j < endIndex && /\s/.test(source[j])) {
        j += 1;
      }
      if (source[j] === "{") {
        let blockDepth = 0;
        let k = j;
        while (k < endIndex) {
          const innerSkipped = skipNonCode(source, k, endIndex);
          if (innerSkipped !== k) {
            k = innerSkipped;
            continue;
          }
          if (source[k] === "{") {
            blockDepth += 1;
          } else if (source[k] === "}") {
            blockDepth -= 1;
            if (blockDepth === 0) {
              return { start: i, openBrace: j, closeBrace: k };
            }
          }
          k += 1;
        }
        throw new Error(`Unclosed Gradle block "${blockName}".`);
      }
    }

    i += 1;
  }

  return null;
}

/**
 * Injects production release signingConfigs and switches only buildTypes.release
 * from signingConfigs.debug to signingConfigs.release.
 */
export function injectReleaseSigningConfig(gradleSource) {
  const androidBlock = findNamedBlock(gradleSource, "android");
  const scopeStart = androidBlock ? androidBlock.openBrace + 1 : 0;
  const scopeEnd = androidBlock ? androidBlock.closeBrace : gradleSource.length;

  const signingConfigs = findNamedBlock(gradleSource, "signingConfigs", scopeStart, scopeEnd);
  if (!signingConfigs) {
    throw new Error("Could not find signingConfigs block in android/app/build.gradle.");
  }

  let updated = gradleSource;
  const existingReleaseSigning = findNamedBlock(
    updated,
    "release",
    signingConfigs.openBrace + 1,
    signingConfigs.closeBrace
  );

  if (!existingReleaseSigning) {
    const beforeClose = updated.slice(0, signingConfigs.closeBrace).replace(/[ \t]*$/, "");
    const afterClose = updated.slice(signingConfigs.closeBrace);
    const separator = beforeClose.endsWith("\n") ? "" : "\n";
    updated = `${beforeClose}${separator}${RELEASE_SIGNING_BLOCK}\n    ${afterClose}`;
  }

  const updatedAndroid = findNamedBlock(updated, "android");
  const btScopeStart = updatedAndroid ? updatedAndroid.openBrace + 1 : 0;
  const btScopeEnd = updatedAndroid ? updatedAndroid.closeBrace : updated.length;

  const buildTypes = findNamedBlock(updated, "buildTypes", btScopeStart, btScopeEnd);
  if (!buildTypes) {
    throw new Error("Could not find buildTypes block in android/app/build.gradle.");
  }

  const releaseBuildType = findNamedBlock(
    updated,
    "release",
    buildTypes.openBrace + 1,
    buildTypes.closeBrace
  );
  if (!releaseBuildType) {
    throw new Error("Could not find buildTypes.release block in android/app/build.gradle.");
  }

  const releaseBody = updated.slice(releaseBuildType.openBrace, releaseBuildType.closeBrace + 1);
  const hasReleaseSigning = /^[ \t]*signingConfig\s+signingConfigs\.release\b/m.test(releaseBody);

  if (!hasReleaseSigning) {
    const patchedBody = releaseBody.replace(
      /^([ \t]*signingConfig\s+)signingConfigs\.debug\b/m,
      "$1signingConfigs.release"
    );
    if (patchedBody === releaseBody) {
      throw new Error(
        "Failed to switch buildTypes.release from signingConfigs.debug to signingConfigs.release."
      );
    }
    updated =
      updated.slice(0, releaseBuildType.openBrace) +
      patchedBody +
      updated.slice(releaseBuildType.closeBrace + 1);
  }

  // Post-condition guard: buildTypes.debug must stay debug and buildTypes.release must be release.
  const finalAndroid = findNamedBlock(updated, "android");
  const finalBt = findNamedBlock(
    updated,
    "buildTypes",
    finalAndroid ? finalAndroid.openBrace + 1 : 0,
    finalAndroid ? finalAndroid.closeBrace : updated.length
  );
  const finalDebug = finalBt
    ? findNamedBlock(updated, "debug", finalBt.openBrace + 1, finalBt.closeBrace)
    : null;
  const finalRelease = finalBt
    ? findNamedBlock(updated, "release", finalBt.openBrace + 1, finalBt.closeBrace)
    : null;

  if (
    !finalRelease ||
    !/^[ \t]*signingConfig\s+signingConfigs\.release\b/m.test(
      updated.slice(finalRelease.openBrace, finalRelease.closeBrace + 1)
    )
  ) {
    throw new Error(
      "Post-condition failed: buildTypes.release does not use signingConfigs.release."
    );
  }
  if (
    finalDebug &&
    /^[ \t]*signingConfig\s+signingConfigs\.release\b/m.test(
      updated.slice(finalDebug.openBrace, finalDebug.closeBrace + 1)
    )
  ) {
    throw new Error(
      "Post-condition failed: buildTypes.debug was unexpectedly modified to release."
    );
  }

  return updated;
}

function runCli() {
  const mode = process.argv[2];

  if (mode === "--sync-version") {
    const rawTag = process.env.RELEASE_VERSION || "";
    const rawVersionCode = process.env.ANDROID_VERSION_CODE ?? "1";
    const versionName = parseAndValidateReleaseVersion(rawTag);
    const versionCode = parseAndValidateVersionCode(rawVersionCode);

    if (!versionName) {
      console.error(
        `Invalid RELEASE_VERSION "${rawTag}". Expected strict semver like v1.0.0 or 1.0.0-beta.1.`
      );
      process.exit(1);
    }
    if (versionCode === null) {
      console.error(
        `Invalid ANDROID_VERSION_CODE "${rawVersionCode}". Expected an integer between 1 and ${MAX_ANDROID_VERSION_CODE}.`
      );
      process.exit(1);
    }

    const appJsonPath = path.join(mobileRoot, "app.json");
    const appJson = JSON.parse(fs.readFileSync(appJsonPath, "utf8"));
    appJson.expo.version = versionName;
    appJson.expo.android = {
      ...(appJson.expo.android ?? {}),
      versionCode,
    };
    appJson.expo.ios = {
      ...(appJson.expo.ios ?? {}),
      buildNumber: String(versionCode),
    };

    fs.writeFileSync(appJsonPath, `${JSON.stringify(appJson, null, 2)}\n`, "utf8");
    console.log(`Synced app.json: version=${versionName}, versionCode=${versionCode}`);
    process.exit(0);
  }

  if (mode === "--inject-signing") {
    const buildGradlePath = path.join(mobileRoot, "android", "app", "build.gradle");
    if (!fs.existsSync(buildGradlePath)) {
      console.error(
        `Missing ${buildGradlePath}. Run "npx expo prebuild --platform android" first.`
      );
      process.exit(1);
    }

    const gradle = fs.readFileSync(buildGradlePath, "utf8");
    let updated;
    try {
      updated = injectReleaseSigningConfig(gradle);
    } catch (error) {
      console.error(error instanceof Error ? error.message : String(error));
      process.exit(1);
    }

    fs.writeFileSync(buildGradlePath, updated, "utf8");
    console.log("Injected production release signingConfig into android/app/build.gradle.");
    process.exit(0);
  }

  console.error(
    "Usage: node scripts/configure-android-release.mjs [--sync-version | --inject-signing]"
  );
  process.exit(1);
}

const isDirectExecution =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);
if (isDirectExecution) {
  runCli();
}
