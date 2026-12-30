import { transformSync } from "@babel/core";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

interface ModuleSpecifier {
  specifier: string;
  line: number;
}

interface ArchitectureImportBoundaryModule {
  toPosixPath: (value: string) => string;
  extractModuleSpecifiers: (sourceText: string, fileName: string) => ModuleSpecifier[];
  checkUiImportBoundary: (input: {
    filePath: string;
    specifier: string;
    srcRoot: string;
  }) => string | null;
  checkSourceFilePlacement: (input: { filePath: string; srcRoot: string }) => string | null;
  hasUntypedDrizzleSql: (sourceText: string) => boolean;
}

function loadArchitectureImportBoundary(): ArchitectureImportBoundaryModule {
  const scriptPath = path.resolve(__dirname, "../../../scripts/architectureImportBoundary.mjs");
  const source = fs.readFileSync(scriptPath, "utf8");
  const transformed = transformSync(source, {
    filename: scriptPath,
    babelrc: false,
    configFile: false,
    plugins: ["@babel/plugin-transform-modules-commonjs"],
  });
  if (!transformed?.code) {
    throw new Error("Failed to transpile architectureImportBoundary.mjs for Jest.");
  }
  const mod = { exports: {} as ArchitectureImportBoundaryModule };
  const wrapper = vm.runInThisContext(
    `(function(exports, require, module, __filename, __dirname) {\n${transformed.code}\n})`,
    { filename: scriptPath }
  );
  wrapper(mod.exports, require, mod, scriptPath, path.dirname(scriptPath));
  return mod.exports;
}

const { toPosixPath, extractModuleSpecifiers, checkUiImportBoundary, checkSourceFilePlacement } =
  loadArchitectureImportBoundary();

const srcRoot = path.resolve(__dirname, "../../../src");
const uiRoot = path.join(srcRoot, "components", "suryoye-ui");
const featureScreen = path.join(srcRoot, "features", "alphabet", "AlphabetHubScreen.tsx");
const testConsumer = path.resolve(srcRoot, "..", "tests", "unit", "components", "Pill.test.tsx");
const uiControlFile = path.join(uiRoot, "controls", "Pill.tsx");
const uiBarrelFile = path.join(uiRoot, "index.ts");
const storeFile = path.join(srcRoot, "store", "useAppStore.ts");
const feedbackEngineFile = path.join(srcRoot, "features", "feedback", "engine", "sentrySetup.ts");

describe("architectureImportBoundary extractModuleSpecifiers", () => {
  it("collects static, type, re-export, require, and dynamic import specifiers", () => {
    const source = [
      "import {",
      "  Pill,",
      '} from "@suryoye-ui";',
      'import type { PillProps } from "@suryoye-ui";',
      'export { SuryoyeButton } from "./controls/SuryoyeButton";',
      'export * from "./display/LevelBadge";',
      'import legacy = require("legacy-package");',
      'const rn = require("react-native");',
      "const template = require(`expo-audio`);",
      'const load = () => import("@suryoye-ui");',
      "const alsoLoad = () => import(`./overlays/BottomSheet`);",
      'jest.mock("expo-haptics", () => ({}));',
    ].join("\n");

    expect(extractModuleSpecifiers(source, "sample.ts")).toEqual([
      { specifier: "@suryoye-ui", line: 1 },
      { specifier: "@suryoye-ui", line: 4 },
      { specifier: "./controls/SuryoyeButton", line: 5 },
      { specifier: "./display/LevelBadge", line: 6 },
      { specifier: "legacy-package", line: 7 },
      { specifier: "react-native", line: 8 },
      { specifier: "expo-audio", line: 9 },
      { specifier: "@suryoye-ui", line: 10 },
      { specifier: "./overlays/BottomSheet", line: 11 },
    ]);
  });

  it("ignores jest.mock while still collecting a real require in the same test", () => {
    const source = [
      'jest.mock("../../../src/components/suryoye-ui/controls/Pill", () => ({}));',
      'jest.mock("@suryoye-ui", () => ({}));',
      'const pill = require("../../../src/components/suryoye-ui/controls/Pill");',
    ].join("\n");

    const specifiers = extractModuleSpecifiers(source, testConsumer);
    expect(specifiers).toEqual([
      { specifier: "../../../src/components/suryoye-ui/controls/Pill", line: 3 },
    ]);
    expect(
      checkUiImportBoundary({
        filePath: testConsumer,
        specifier: specifiers[0].specifier,
        srcRoot,
      })
    ).not.toBeNull();
  });

  it("parses TSX files with JSX enabled", () => {
    const source = 'import { Pill } from "@suryoye-ui";\nexport const View = () => <Pill />;';
    expect(extractModuleSpecifiers(source, "sample.tsx")).toEqual([
      { specifier: "@suryoye-ui", line: 1 },
    ]);
  });
});

describe("architectureImportBoundary external imports", () => {
  it("allows only the exact @suryoye-ui alias outside the UI map", () => {
    expect(
      checkUiImportBoundary({ filePath: featureScreen, specifier: "@suryoye-ui", srcRoot })
    ).toBeNull();
    expect(
      checkUiImportBoundary({ filePath: testConsumer, specifier: "@suryoye-ui", srcRoot })
    ).toBeNull();
  });

  it("lets only the own unit test import an internal UI module", () => {
    const specifier = "../../../src/components/suryoye-ui/layout/ScrollOverflowHint";
    const ownTest = path.join(path.dirname(testConsumer), "ScrollOverflowHint.test.tsx");
    expect(checkUiImportBoundary({ filePath: ownTest, specifier, srcRoot })).toBeNull();
    expect(checkUiImportBoundary({ filePath: testConsumer, specifier, srcRoot })).not.toBeNull();
    expect(
      checkUiImportBoundary({
        filePath: ownTest,
        specifier: "../../../src/components/suryoye-ui/controls/Pill",
        srcRoot,
      })
    ).not.toBeNull();
  });

  it("rejects relative, src-alias, and subpath imports of the UI map", () => {
    expect(
      checkUiImportBoundary({
        filePath: featureScreen,
        specifier: "../../components/suryoye-ui/controls/Pill",
        srcRoot,
      })
    ).not.toBeNull();
    expect(
      checkUiImportBoundary({
        filePath: featureScreen,
        specifier: "@/components/suryoye-ui/controls/Pill",
        srcRoot,
      })
    ).not.toBeNull();
    expect(
      checkUiImportBoundary({
        filePath: featureScreen,
        specifier: "@/components/suryoye-ui",
        srcRoot,
      })
    ).not.toBeNull();
    expect(
      checkUiImportBoundary({
        filePath: featureScreen,
        specifier: "@suryoye-ui/controls/Pill",
        srcRoot,
      })
    ).not.toBeNull();
    expect(
      checkUiImportBoundary({
        filePath: testConsumer,
        specifier: "../../../src/components/suryoye-ui/controls/Pill",
        srcRoot,
      })
    ).not.toBeNull();
    expect(
      checkUiImportBoundary({
        filePath: testConsumer,
        specifier: "@suryoye-ui/controls/Pill",
        srcRoot,
      })
    ).not.toBeNull();
  });
});

describe("architectureImportBoundary internal UI imports", () => {
  it("rejects alias, src-map, and barrel imports inside the UI map", () => {
    expect(
      checkUiImportBoundary({ filePath: uiControlFile, specifier: "@suryoye-ui", srcRoot })
    ).not.toBeNull();
    expect(
      checkUiImportBoundary({
        filePath: uiControlFile,
        specifier: "@suryoye-ui/controls/Pill",
        srcRoot,
      })
    ).not.toBeNull();
    expect(
      checkUiImportBoundary({
        filePath: uiControlFile,
        specifier: "@/components/suryoye-ui/controls/Pill",
        srcRoot,
      })
    ).not.toBeNull();
    expect(
      checkUiImportBoundary({ filePath: uiControlFile, specifier: "../index", srcRoot })
    ).not.toBeNull();
    expect(
      checkUiImportBoundary({ filePath: uiControlFile, specifier: "..", srcRoot })
    ).not.toBeNull();
  });

  it("allows concrete relative imports, non-UI src aliases, and barrel re-exports", () => {
    expect(
      checkUiImportBoundary({
        filePath: uiControlFile,
        specifier: "./SuryoyeButton",
        srcRoot,
      })
    ).toBeNull();
    expect(
      checkUiImportBoundary({
        filePath: uiControlFile,
        specifier: "../display/LevelBadge",
        srcRoot,
      })
    ).toBeNull();
    expect(
      checkUiImportBoundary({
        filePath: uiControlFile,
        specifier: "@/theme/colors",
        srcRoot,
      })
    ).toBeNull();
    expect(
      checkUiImportBoundary({
        filePath: uiBarrelFile,
        specifier: "./controls/Pill",
        srcRoot,
      })
    ).toBeNull();
  });
});

describe("architectureImportBoundary lower-layer back-import ban", () => {
  it("rejects UI imports from src/store and feedback/engine", () => {
    expect(
      checkUiImportBoundary({ filePath: storeFile, specifier: "@suryoye-ui", srcRoot })
    ).not.toBeNull();
    expect(
      checkUiImportBoundary({
        filePath: storeFile,
        specifier: "../components/suryoye-ui/controls/Pill",
        srcRoot,
      })
    ).not.toBeNull();
    expect(
      checkUiImportBoundary({
        filePath: feedbackEngineFile,
        specifier: "@/components/suryoye-ui",
        srcRoot,
      })
    ).not.toBeNull();
    expect(
      checkUiImportBoundary({
        filePath: feedbackEngineFile,
        specifier: "@suryoye-ui/controls/Pill",
        srcRoot,
      })
    ).not.toBeNull();
    expect(
      checkUiImportBoundary({
        filePath: feedbackEngineFile,
        specifier: "../../../components/suryoye-ui/display/LevelBadge",
        srcRoot,
      })
    ).not.toBeNull();
  });

  it("still allows non-UI imports in protected lower layers", () => {
    expect(
      checkUiImportBoundary({ filePath: storeFile, specifier: "@/db/schema", srcRoot })
    ).toBeNull();
  });
});

describe("architectureImportBoundary slash normalization", () => {
  it("normalizes backslash-containing paths with toPosixPath", () => {
    const windowsPath = "C:\\coding\\zayto\\mobile\\src\\components\\suryoye-ui\\index.ts";
    expect(toPosixPath(windowsPath)).toBe(
      "C:/coding/zayto/mobile/src/components/suryoye-ui/index.ts"
    );
  });

  it("classifies backslash-containing file paths and specifiers", () => {
    const windowsStyleUiFile = toPosixPath(uiControlFile).replace(/\//g, "\\");
    expect(
      checkUiImportBoundary({
        filePath: windowsStyleUiFile,
        specifier: "..\\index",
        srcRoot: toPosixPath(srcRoot),
      })
    ).not.toBeNull();
  });
});

describe("architectureImportBoundary ADR-020/021 extended guards", () => {
  const errorViewFile = path.join(srcRoot, "components", "errors", "AppErrorView.tsx");
  const featureModelFile = path.join(srcRoot, "features", "lesson", "model", "lessonModel.ts");

  it("blocks components/errors/ and features/*/model/ from importing @suryoye-ui", () => {
    expect(
      checkUiImportBoundary({
        filePath: errorViewFile,
        specifier: "@suryoye-ui",
        srcRoot,
      })
    ).not.toBeNull();
    expect(
      checkUiImportBoundary({
        filePath: featureModelFile,
        specifier: "@suryoye-ui",
        srcRoot,
      })
    ).not.toBeNull();
  });

  it("blocks bare src/ bypasses outside suryoye-ui", () => {
    expect(
      checkUiImportBoundary({
        filePath: featureScreen,
        specifier: "src/components/suryoye-ui/controls/Pill",
        srcRoot,
      })
    ).not.toBeNull();
  });

  it("blocks suryoye-ui from importing engine, store, db, or features (ADR-020)", () => {
    for (const forbidden of [
      "@/engine/audio",
      "@/store/useAppStore",
      "@/db/schema",
      "@/core/db/repositories",
      "@/features/lesson/model/lessonModel",
    ]) {
      expect(
        checkUiImportBoundary({
          filePath: uiControlFile,
          specifier: forbidden,
          srcRoot,
        })
      ).not.toBeNull();
    }
  });

  it("restricts suryoye-ui/index.ts to concrete non-index files inside suryoye-ui", () => {
    expect(
      checkUiImportBoundary({
        filePath: uiBarrelFile,
        specifier: "./controls/Pill",
        srcRoot,
      })
    ).toBeNull();
    expect(
      checkUiImportBoundary({
        filePath: uiBarrelFile,
        specifier: "@/engine/audio",
        srcRoot,
      })
    ).not.toBeNull();
    expect(
      checkUiImportBoundary({
        filePath: uiBarrelFile,
        specifier: "../errors/AppErrorView",
        srcRoot,
      })
    ).not.toBeNull();
    expect(
      checkUiImportBoundary({
        filePath: uiBarrelFile,
        specifier: "./index",
        srcRoot,
      })
    ).not.toBeNull();
  });

  it("extracts ImportTypeNode, require.resolve, jest.requireActual, jest.requireMock, and parenthesized calls", () => {
    const sample = [
      'type P = import("../../components/suryoye-ui/controls/Pill").PillProps;',
      'const a = require.resolve("@suryoye-ui/controls/Pill");',
      'const b = jest.requireActual("@suryoye-ui/controls/Pill");',
      'const c = jest.requireMock("@suryoye-ui/controls/Pill");',
      'const d = require(("@suryoye-ui/controls/Pill"));',
    ].join("\n");
    const specs = extractModuleSpecifiers(sample, "sample.ts").map((r) => r.specifier);
    expect(specs).toEqual([
      "../../components/suryoye-ui/controls/Pill",
      "@suryoye-ui/controls/Pill",
      "@suryoye-ui/controls/Pill",
      "@suryoye-ui/controls/Pill",
      "@suryoye-ui/controls/Pill",
    ]);
  });
});

describe("architectureImportBoundary dependency gaps", () => {
  const check = (filePath: string, specifier: string) =>
    checkUiImportBoundary({ filePath, specifier, srcRoot });

  it("blocks bare src/ imports inside suryoye-ui", () => {
    expect(check(uiControlFile, "src/theme/colors")).not.toBeNull();
    expect(check(uiControlFile, "@/theme/colors")).toBeNull();
  });

  it.each([
    "@/app/_layout",
    "@/components/shell/XpGainToast",
    "@/components/audio/BoundAudioIconButton",
    "@/components/exercises/ShadowRecorderControl",
    "@/components/typography/MixedScriptText",
    "@/components/errors/AppErrorView",
    "../../shell/XpGainToast",
    "@/hooks/useMicPermission",
  ])("blocks suryoye-ui from importing %s", (specifier) => {
    expect(check(uiControlFile, specifier)).not.toBeNull();
  });

  it("allows the keyboard hook, core utils, theme, and sibling primitives in suryoye-ui", () => {
    for (const specifier of [
      "@/hooks/useKeyboardHeight",
      "../../../hooks/useKeyboardHeight",
      "@/core/utils/hapticsUtils",
      "@/theme/tokens",
      "../display/SurfaceCard",
      "react-native",
    ]) {
      expect(check(uiControlFile, specifier)).toBeNull();
    }
  });

  it("keeps components/errors independent from components/shell", () => {
    const errorsFile = path.join(srcRoot, "components", "errors", "RootErrorBoundary.tsx");
    expect(check(errorsFile, "../shell/XpGainToast")).not.toBeNull();
    expect(check(errorsFile, "@/components/shell/XpGainToast")).not.toBeNull();
    expect(check(errorsFile, "../../features/feedback/engine/sentrySetup")).toBeNull();
    expect(check(featureScreen, "../../components/shell/XpGainToast")).toBeNull();
  });
});

describe("architectureImportBoundary file placement", () => {
  const place = (...segments: string[]) =>
    checkSourceFilePlacement({ filePath: path.join(srcRoot, ...segments), srcRoot });

  it("rejects loose UI files, unknown UI groups, and feature barrels", () => {
    expect(place("components", "suryoye-ui", "Pill.tsx")).not.toBeNull();
    expect(place("components", "suryoye-ui", "misc", "Pill.tsx")).not.toBeNull();
    expect(place("features", "lesson", "index.ts")).not.toBeNull();
    expect(place("features", "lesson", "components", "index.tsx")).not.toBeNull();
  });

  it("allows the root barrel, known UI groups, and route or feature files", () => {
    expect(place("components", "suryoye-ui", "index.ts")).toBeNull();
    for (const group of ["controls", "display", "feedback", "layout", "overlays"]) {
      expect(place("components", "suryoye-ui", group, "Pill.tsx")).toBeNull();
    }
    expect(place("app", "settings", "index.tsx")).toBeNull();
    expect(place("features", "lesson", "LessonScreen.tsx")).toBeNull();
  });
});

describe("hasUntypedDrizzleSql", () => {
  const { hasUntypedDrizzleSql } = loadArchitectureImportBoundary();

  test.each([
    "tx.run(statement);",
    'this.db.run("DELETE FROM words");',
    "db.all(`SELECT * FROM words`)",
    "tx.get(QUERIES.first)",
    "db.run(\n  statement\n)",
    "db.run(sql.raw(statement))",
  ])("rejects %j", (source) => expect(hasUntypedDrizzleSql(source)).toBe(true));

  test.each([
    "tx.run(sql`DELETE FROM ${words}`);",
    "tx.delete(words).run();",
    "tx.insert(words).values(rows).run();",
    "wordById.get(id)",
    "db.runSync(statement)",
  ])("allows %j", (source) => expect(hasUntypedDrizzleSql(source)).toBe(false));
});
