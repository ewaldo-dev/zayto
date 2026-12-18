import { transformSync } from "@babel/core";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import vm from "node:vm";

interface GradleBlockSpan {
  start: number;
  openBrace: number;
  closeBrace: number;
}

interface ConfigureAndroidReleaseModule {
  findNamedBlock: (
    source: string,
    blockName: string,
    startIndex?: number,
    endIndex?: number
  ) => GradleBlockSpan | null;
  injectReleaseSigningConfig: (gradleSource: string) => string;
  parseAndValidateReleaseVersion: (rawTag: unknown) => string | null;
  parseAndValidateVersionCode: (rawCode: unknown) => number | null;
}

function loadConfigureAndroidRelease(): ConfigureAndroidReleaseModule {
  const scriptPath = path.resolve(__dirname, "../../../scripts/configure-android-release.mjs");
  const source = fs
    .readFileSync(scriptPath, "utf8")
    .replace(/\bimport\.meta\.url\b/g, JSON.stringify(pathToFileURL(scriptPath).href));
  const transformed = transformSync(source, {
    filename: scriptPath,
    babelrc: false,
    configFile: false,
    plugins: ["@babel/plugin-transform-modules-commonjs"],
  });
  if (!transformed?.code) {
    throw new Error("Failed to transpile configure-android-release.mjs for Jest.");
  }
  const mod = { exports: {} as ConfigureAndroidReleaseModule };
  const wrapper = vm.runInThisContext(
    `(function(exports, require, module, __filename, __dirname) {\n${transformed.code}\n})`,
    { filename: scriptPath }
  );
  wrapper(mod.exports, require, mod, scriptPath, path.dirname(scriptPath));
  return mod.exports;
}

const {
  findNamedBlock,
  injectReleaseSigningConfig,
  parseAndValidateReleaseVersion,
  parseAndValidateVersionCode,
} = loadConfigureAndroidRelease();

function sliceBlock(source: string, span: GradleBlockSpan | null): string {
  if (!span) {
    throw new Error("Expected Gradle block to be present.");
  }
  return source.slice(span.openBrace + 1, span.closeBrace);
}

describe("configure-android-release.mjs parseAndValidateReleaseVersion", () => {
  it("accepts clean semantic versions and prerelease tags", () => {
    expect(parseAndValidateReleaseVersion("v1.0.0")).toBe("1.0.0");
    expect(parseAndValidateReleaseVersion("1.2.3")).toBe("1.2.3");
    expect(parseAndValidateReleaseVersion("v2.4.1-beta.1")).toBe("2.4.1-beta.1");
    expect(parseAndValidateReleaseVersion("v1.0.0-rc.2")).toBe("1.0.0-rc.2");
  });

  it("rejects Groovy injection, quotes, path traversal, and non-strings", () => {
    expect(parseAndValidateReleaseVersion('v1.0.0"${1+1}"')).toBeNull();
    expect(parseAndValidateReleaseVersion('v1.0.0" // comment')).toBeNull();
    expect(parseAndValidateReleaseVersion("v1.0.0/../../pwn")).toBeNull();
    expect(parseAndValidateReleaseVersion("v1.0.0\\evil")).toBeNull();
    expect(parseAndValidateReleaseVersion("v1.0.0 extra")).toBeNull();
    expect(parseAndValidateReleaseVersion("v1.0.0-")).toBeNull();
    expect(parseAndValidateReleaseVersion("")).toBeNull();
    expect(parseAndValidateReleaseVersion(null)).toBeNull();
    expect(parseAndValidateReleaseVersion(100)).toBeNull();
  });
});

describe("configure-android-release.mjs parseAndValidateVersionCode", () => {
  it("accepts positive integers within Google Play limits", () => {
    expect(parseAndValidateVersionCode("1")).toBe(1);
    expect(parseAndValidateVersionCode("1557783")).toBe(1557783);
    expect(parseAndValidateVersionCode("2100000000")).toBe(2100000000);
  });

  it("rejects zero, negative, non-numeric, out-of-range, and non-string values", () => {
    expect(parseAndValidateVersionCode("0")).toBeNull();
    expect(parseAndValidateVersionCode("-5")).toBeNull();
    expect(parseAndValidateVersionCode("01")).toBeNull();
    expect(parseAndValidateVersionCode("12abc")).toBeNull();
    expect(parseAndValidateVersionCode("")).toBeNull();
    expect(parseAndValidateVersionCode("2100000001")).toBeNull();
    expect(parseAndValidateVersionCode("1797534208000")).toBeNull();
    expect(parseAndValidateVersionCode(null)).toBeNull();
    expect(parseAndValidateVersionCode(42)).toBeNull();
  });
});

describe("configure-android-release.mjs findNamedBlock", () => {
  it("ignores comments, strings, triple-quoted Groovy strings, and nested blocks", () => {
    const source = `
      // release { fake }
      /* release { fake } */
      def note = """
        release { fake }
      """
      def singleNote = '''
        release { fake }
      '''
      wrapper {
        release { ignoredNested }
      }
      release {
        nested { value = 1 }
      }
    `;
    const span = findNamedBlock(source, "release");
    expect(sliceBlock(source, span)).toContain("nested { value = 1 }");
    expect(sliceBlock(source, span)).not.toContain("fake");
    expect(sliceBlock(source, span)).not.toContain("ignoredNested");
  });

  it("rejects chained property calls like foo.release { ... }", () => {
    const source = `
      foo.release {
        notSelected = true
      }
      release {
        selected = true
      }
    `;
    const span = findNamedBlock(source, "release");
    expect(sliceBlock(source, span)).toContain("selected = true");
    expect(sliceBlock(source, span)).not.toContain("notSelected");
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
    const result = injectReleaseSigningConfig(SAMPLE_EXPO_BUILD_GRADLE);

    const androidBlock = findNamedBlock(result, "android");
    const androidBody = sliceBlock(result, androidBlock);
    const signingConfigsBody = sliceBlock(
      androidBody,
      findNamedBlock(androidBody, "signingConfigs")
    );
    const releaseSigningBody = sliceBlock(
      signingConfigsBody,
      findNamedBlock(signingConfigsBody, "release")
    );
    expect(releaseSigningBody).toContain('storeFile file(System.getenv("ANDROID_KEYSTORE_PATH"))');
    expect(releaseSigningBody).toContain('keyPassword System.getenv("ANDROID_KEY_PASSWORD")');

    const buildTypesBody = sliceBlock(androidBody, findNamedBlock(androidBody, "buildTypes"));
    const debugBody = sliceBlock(buildTypesBody, findNamedBlock(buildTypesBody, "debug"));
    const releaseBody = sliceBlock(buildTypesBody, findNamedBlock(buildTypesBody, "release"));

    expect(debugBody).toContain("signingConfig signingConfigs.debug");
    expect(debugBody).not.toContain("signingConfig signingConfigs.release");
    expect(releaseBody).toMatch(/^[ \t]*signingConfig\s+signingConfigs\.release\b/m);
    expect(releaseBody).not.toMatch(/^[ \t]*signingConfig\s+signingConfigs\.debug\b/m);
    expect(releaseBody).toContain("debugSymbolLevel 'FULL'");
  });

  it("is idempotent when called twice", () => {
    const once = injectReleaseSigningConfig(SAMPLE_EXPO_BUILD_GRADLE);
    const twice = injectReleaseSigningConfig(once);
    expect(twice).toBe(once);
  });

  it("ignores multiline block comments and triple-quoted strings in buildTypes.release", () => {
    const trickyGradle = `android {
    // signingConfigs { fake }
    /* buildTypes { release { signingConfig signingConfigs.debug } } */
    defaultConfig {
        resValue "string", "note", """
            release { signingConfig signingConfigs.debug }
        """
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
            /*
               signingConfig signingConfigs.release
               signingConfig signingConfigs.debug
            */
            signingConfig signingConfigs.debug
        }
    }
}
`;
    const result = injectReleaseSigningConfig(trickyGradle);
    const androidBody = sliceBlock(result, findNamedBlock(result, "android"));
    const buildTypesBody = sliceBlock(androidBody, findNamedBlock(androidBody, "buildTypes"));
    const debugBody = sliceBlock(buildTypesBody, findNamedBlock(buildTypesBody, "debug"));
    const releaseBody = sliceBlock(buildTypesBody, findNamedBlock(buildTypesBody, "release"));

    expect(result).toContain('"""\n            release { signingConfig signingConfigs.debug }');
    expect(debugBody).toContain("signingConfig signingConfigs.debug");
    expect(releaseBody).toContain("/*\n               signingConfig signingConfigs.release");
    expect(releaseBody).toMatch(/\n\s*signingConfig signingConfigs\.release\s*$/);
  });

  it("supports Groovy assignment syntax with equals sign", () => {
    const equalsGradle = `android {
    signingConfigs {
        debug {
            storeFile file('debug.keystore')
        }
    }
    buildTypes {
        release {
            signingConfig = signingConfigs.debug
        }
    }
}
`;
    const result = injectReleaseSigningConfig(equalsGradle);
    const androidBody = sliceBlock(result, findNamedBlock(result, "android"));
    const buildTypesBody = sliceBlock(androidBody, findNamedBlock(androidBody, "buildTypes"));
    const releaseBody = sliceBlock(buildTypesBody, findNamedBlock(buildTypesBody, "release"));
    expect(releaseBody).toContain("signingConfig = signingConfigs.release");
  });

  it("replaces an incomplete placeholder signingConfigs.release block", () => {
    const placeholderGradle = `android {
    signingConfigs {
        debug {
            storeFile file('debug.keystore')
        }
        release {}
    }
    buildTypes {
        release {
            signingConfig signingConfigs.debug
        }
    }
}
`;
    const result = injectReleaseSigningConfig(placeholderGradle);
    const androidBody = sliceBlock(result, findNamedBlock(result, "android"));
    const signingConfigsBody = sliceBlock(
      androidBody,
      findNamedBlock(androidBody, "signingConfigs")
    );
    const releaseSigningBody = sliceBlock(
      signingConfigsBody,
      findNamedBlock(signingConfigsBody, "release")
    );
    expect(releaseSigningBody).toContain('storeFile file(System.getenv("ANDROID_KEYSTORE_PATH"))');
    expect(releaseSigningBody).toContain('keyPassword System.getenv("ANDROID_KEY_PASSWORD")');
  });

  it("preserves two-space closing indentation for signingConfigs", () => {
    const twoSpaceGradle = `android {
  signingConfigs {
    debug {
      storeFile file('debug.keystore')
    }
  }
  buildTypes {
    release {
      signingConfig signingConfigs.debug
    }
    debug {
      signingConfig signingConfigs.debug
    }
  }
}
`;
    const result = injectReleaseSigningConfig(twoSpaceGradle);
    expect(result).toContain("      release {\n");
    expect(result).toContain("      }\n  }\n");
    const androidBody = sliceBlock(result, findNamedBlock(result, "android"));
    const buildTypesBody = sliceBlock(androidBody, findNamedBlock(androidBody, "buildTypes"));
    const debugBody = sliceBlock(buildTypesBody, findNamedBlock(buildTypesBody, "debug"));
    const releaseBody = sliceBlock(buildTypesBody, findNamedBlock(buildTypesBody, "release"));
    expect(releaseBody).toContain("signingConfig signingConfigs.release");
    expect(debugBody).toContain("signingConfig signingConfigs.debug");
  });

  it("throws specific errors when required blocks or signingConfig are missing", () => {
    expect(() =>
      injectReleaseSigningConfig(
        "android { buildTypes { release { signingConfig signingConfigs.debug } } }"
      )
    ).toThrow(/Could not find signingConfigs block/);
    expect(() =>
      injectReleaseSigningConfig("android { signingConfigs { debug {} } buildTypes { debug {} } }")
    ).toThrow(/Could not find buildTypes\.release block/);
    expect(() =>
      injectReleaseSigningConfig(
        "android { signingConfigs { debug {} } buildTypes { release {} } }"
      )
    ).toThrow(/Failed to switch buildTypes\.release/);
  });
});

describe("mobile/app.json Android permission policy", () => {
  it("blocks unused foreground service and activity recognition permissions", () => {
    const appJsonPath = path.resolve(__dirname, "../../../app.json");
    const appJson = JSON.parse(fs.readFileSync(appJsonPath, "utf8")) as {
      expo?: { android?: { permissions?: string[]; blockedPermissions?: string[] } };
    };
    const permissions = appJson.expo?.android?.permissions ?? [];
    const blocked = appJson.expo?.android?.blockedPermissions ?? [];
    const requiredBlocked = [
      "android.permission.ACTIVITY_RECOGNITION",
      "android.permission.FOREGROUND_SERVICE",
      "android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK",
    ];
    for (const perm of requiredBlocked) {
      expect(blocked).toContain(perm);
      expect(permissions).not.toContain(perm);
    }
  });
});
