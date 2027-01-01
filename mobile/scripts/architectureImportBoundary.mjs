import path from "node:path";
import ts from "typescript";

const UI_PUBLIC_ALIAS = "@suryoye-ui";
const UI_ROOT_SEGMENTS = ["components", "suryoye-ui"];
const PROTECTED_LOWER_LAYER_SEGMENTS = [
  ["components", "errors"],
  ["core"],
  ["engine"],
  ["store"],
  ["hooks"],
  ["theme"],
  ["db"],
];
const FORBIDDEN_UI_DEPENDENCY_SEGMENTS = [
  ["app"],
  ["components"],
  ["db"],
  ["engine"],
  ["features"],
  ["hooks"],
  ["store"],
];
const ALLOWED_UI_HOOKS = [
  ["hooks", "useKeyboardHeight"],
  ["hooks", "useReduceTransparency"],
];
const UI_GROUP_DIRS = new Set(["controls", "display", "feedback", "layout", "overlays"]);
/** Not exported from the barrel (ADR-021); only the own unit test may import them. */
const INTERNAL_UI_MODULES = [
  "layout/ScrollOverflowHint",
  "display/oliveBranchModel",
  "display/OliveBranchShapes",
  "display/OliveFigure",
  "display/oliveTimelineModel",
  "display/streakGrowthTimelines",
];
const ALLOWED_UI_CORE_SEGMENTS = [["core", "utils"]];
const FEATURE_LOWER_LAYER_DIRS = new Set(["engine", "model", "sessions"]);

const IS_WINDOWS = process.platform === "win32";

export function toPosixPath(value) {
  return value.replace(/\\/g, "/");
}

function toNativePath(value) {
  return path.resolve(toPosixPath(value));
}

function normalizeForCompare(value) {
  return IS_WINDOWS ? value.toLowerCase() : value;
}

function isSamePath(a, b) {
  return normalizeForCompare(path.resolve(a)) === normalizeForCompare(path.resolve(b));
}

function isInsideOrEqual(dir, target) {
  const rel = path.relative(normalizeForCompare(dir), normalizeForCompare(target));
  if (rel === "") return true;
  if (path.isAbsolute(rel)) return false;
  return rel !== ".." && !rel.startsWith(`..${path.sep}`);
}

function isUiBarrelTarget(target, uiRoot) {
  if (!isInsideOrEqual(uiRoot, target)) return false;
  const rel = toPosixPath(path.relative(normalizeForCompare(uiRoot), normalizeForCompare(target)));
  return rel === "" || rel === "index" || /^index\.(ts|tsx|js|jsx|mjs|cjs)$/.test(rel);
}

function isProtectedLowerLayer(filePath, srcRoot) {
  const matchesFixed = PROTECTED_LOWER_LAYER_SEGMENTS.some((segments) =>
    isInsideOrEqual(path.resolve(srcRoot, ...segments), filePath)
  );
  if (matchesFixed) return true;

  const featuresRoot = path.resolve(srcRoot, "features");
  if (!isInsideOrEqual(featuresRoot, filePath)) return false;
  const relParts = toPosixPath(path.relative(featuresRoot, filePath)).split("/");
  // features/<feature>/(engine|model|sessions)/...
  return relParts.length >= 3 && FEATURE_LOWER_LAYER_DIRS.has(relParts[1]);
}

function isForbiddenUiDependency(resolvedTarget, srcRoot) {
  if (isInsideOrEqual(path.resolve(srcRoot, ...UI_ROOT_SEGMENTS), resolvedTarget)) return false;
  const targetWithoutExtension = resolvedTarget.replace(/\.(ts|tsx)$/, "");
  if (
    ALLOWED_UI_HOOKS.some((segments) =>
      isSamePath(path.resolve(srcRoot, ...segments), targetWithoutExtension)
    )
  ) {
    return false;
  }
  if (
    FORBIDDEN_UI_DEPENDENCY_SEGMENTS.some((segments) =>
      isInsideOrEqual(path.resolve(srcRoot, ...segments), resolvedTarget)
    )
  ) {
    return true;
  }
  const coreRoot = path.resolve(srcRoot, "core");
  if (isInsideOrEqual(coreRoot, resolvedTarget)) {
    const isAllowedCore = ALLOWED_UI_CORE_SEGMENTS.some((segments) =>
      isInsideOrEqual(path.resolve(srcRoot, ...segments), resolvedTarget)
    );
    return !isAllowedCore;
  }
  return false;
}

function getScriptKind(fileName) {
  const lower = fileName.toLowerCase();
  if (lower.endsWith(".tsx")) return ts.ScriptKind.TSX;
  if (lower.endsWith(".jsx")) return ts.ScriptKind.JSX;
  if (lower.endsWith(".js") || lower.endsWith(".mjs") || lower.endsWith(".cjs")) {
    return ts.ScriptKind.JS;
  }
  if (lower.endsWith(".json")) return ts.ScriptKind.JSON;
  return ts.ScriptKind.TS;
}

function getLiteralText(node) {
  let current = node;
  while (current && ts.isParenthesizedExpression(current)) {
    current = current.expression;
  }
  if (!current) return null;
  if (ts.isStringLiteral(current) || ts.isNoSubstitutionTemplateLiteral(current)) {
    return current.text;
  }
  return null;
}

function isModuleLoaderCall(node) {
  if (ts.isIdentifier(node.expression) && node.expression.text === "require") return true;
  if (node.expression.kind === ts.SyntaxKind.ImportKeyword) return true;
  if (ts.isPropertyAccessExpression(node.expression)) {
    const obj = node.expression.expression;
    const prop = node.expression.name.text;
    if (ts.isIdentifier(obj) && obj.text === "require" && prop === "resolve") return true;
    if (
      ts.isIdentifier(obj) &&
      obj.text === "jest" &&
      (prop === "requireActual" || prop === "requireMock")
    ) {
      return true;
    }
  }
  return false;
}

export function extractModuleSpecifiers(sourceText, fileName) {
  const sourceFile = ts.createSourceFile(
    fileName,
    sourceText,
    ts.ScriptTarget.Latest,
    false,
    getScriptKind(fileName)
  );
  const results = [];

  function addSpecifier(node, literalText) {
    const { line } = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile));
    results.push({ specifier: literalText, line: line + 1 });
  }

  function visit(node) {
    let specifier = null;

    if (ts.isImportDeclaration(node)) {
      specifier = getLiteralText(node.moduleSpecifier);
    } else if (ts.isExportDeclaration(node)) {
      specifier = getLiteralText(node.moduleSpecifier);
    } else if (ts.isImportTypeNode(node)) {
      if (ts.isLiteralTypeNode(node.argument)) {
        specifier = getLiteralText(node.argument.literal);
      }
    } else if (ts.isImportEqualsDeclaration(node)) {
      const reference = node.moduleReference;
      if (ts.isExternalModuleReference(reference)) {
        specifier = getLiteralText(reference.expression);
      }
    } else if (ts.isCallExpression(node)) {
      if (isModuleLoaderCall(node) && node.arguments.length > 0) {
        specifier = getLiteralText(node.arguments[0]);
      }
    }

    if (specifier !== null) {
      addSpecifier(node, specifier);
    }

    ts.forEachChild(node, visit);
  }

  visit(sourceFile);
  return results;
}

export function checkUiImportBoundary({ filePath, specifier, srcRoot }) {
  const srcRootNative = toNativePath(srcRoot);
  const mobileRootNative = path.dirname(srcRootNative);
  const uiRoot = path.resolve(srcRootNative, ...UI_ROOT_SEGMENTS);
  const fileNative = toNativePath(filePath);
  const normalizedSpecifier = toPosixPath(specifier);

  const isUiFile = isInsideOrEqual(uiRoot, fileNative);
  const isUiIndexFile = isSamePath(fileNative, path.resolve(uiRoot, "index.ts"));

  const aliasExact = normalizedSpecifier === UI_PUBLIC_ALIAS;
  const aliasSubpath = normalizedSpecifier.startsWith(`${UI_PUBLIC_ALIAS}/`);
  const usesSrcAlias = normalizedSpecifier.startsWith("@/");
  const usesBareSrc = normalizedSpecifier === "src" || normalizedSpecifier.startsWith("src/");
  const isRelative =
    normalizedSpecifier === "." ||
    normalizedSpecifier === ".." ||
    normalizedSpecifier.startsWith("./") ||
    normalizedSpecifier.startsWith("../");

  let resolvedTarget = null;
  if (usesSrcAlias) {
    resolvedTarget = path.resolve(srcRootNative, normalizedSpecifier.slice(2));
  } else if (usesBareSrc) {
    resolvedTarget = path.resolve(mobileRootNative, normalizedSpecifier);
  } else if (isRelative) {
    resolvedTarget = path.resolve(path.dirname(fileNative), normalizedSpecifier);
  }

  const errorsRoot = path.resolve(srcRootNative, "components", "errors");
  const shellRoot = path.resolve(srcRootNative, "components", "shell");
  if (
    resolvedTarget !== null &&
    isInsideOrEqual(errorsRoot, fileNative) &&
    isInsideOrEqual(shellRoot, resolvedTarget)
  ) {
    return `Error-isolation modules must not import from components/shell (found "${specifier}").`;
  }

  if (isUiFile) {
    if (isUiIndexFile) {
      if (
        !isRelative ||
        resolvedTarget === null ||
        !isInsideOrEqual(uiRoot, resolvedTarget) ||
        isUiBarrelTarget(resolvedTarget, uiRoot)
      ) {
        return `UI root index.ts may only re-export concrete non-index files inside src/components/suryoye-ui (found "${specifier}").`;
      }
      return null;
    }

    if (aliasExact || aliasSubpath) {
      return `UI files must not import the public alias "${specifier}"; use a direct relative import to the concrete sibling or group component.`;
    }
    if (
      (usesSrcAlias || usesBareSrc) &&
      resolvedTarget !== null &&
      isInsideOrEqual(uiRoot, resolvedTarget)
    ) {
      return `UI files must not reach the UI map via "${specifier}"; use a direct relative import to the concrete sibling or group component.`;
    }
    if (usesBareSrc) {
      return `Bare "src/..." imports are forbidden inside suryoye-ui (found "${specifier}"); use "@/" or a direct relative import.`;
    }
    if (isRelative && resolvedTarget !== null && isUiBarrelTarget(resolvedTarget, uiRoot)) {
      return `UI files (except index.ts) must not import the UI barrel via "${specifier}"; import the concrete sibling or group component instead.`;
    }
    if (resolvedTarget !== null && isForbiddenUiDependency(resolvedTarget, srcRootNative)) {
      return `Suryoye UI must remain pure UI and must not import from app, engine, store, db, features, other component folders, or hooks except useKeyboardHeight (found "${specifier}").`;
    }
    return null;
  }

  if (usesBareSrc) {
    return `Bare "src/..." imports are forbidden across the codebase (found "${specifier}"); use "@/" or relative imports (or "@suryoye-ui" for shared UI).`;
  }

  const targetsUiMap =
    aliasExact ||
    aliasSubpath ||
    (resolvedTarget !== null && isInsideOrEqual(uiRoot, resolvedTarget));

  if (!targetsUiMap) return null;

  if (isProtectedLowerLayer(fileNative, srcRootNative)) {
    return `Lower-layer and error-isolation modules must not import Suryoye UI components: "${specifier}".`;
  }
  if (aliasExact) return null;
  const isOwnUnitTest = INTERNAL_UI_MODULES.some(
    (modulePath) =>
      isRelative &&
      isSamePath(resolvedTarget, path.resolve(uiRoot, modulePath)) &&
      isSamePath(
        fileNative,
        path.resolve(
          mobileRootNative,
          `tests/unit/components/${path.posix.basename(modulePath)}.test.tsx`
        )
      )
  );
  if (isOwnUnitTest) return null;
  return `Suryoye UI must only be imported via the exact "${UI_PUBLIC_ALIAS}" alias outside src/components/suryoye-ui (found "${specifier}").`;
}

/** Guards where files may live: no loose UI files, unknown UI groups, or feature barrels. */
export function checkSourceFilePlacement({ filePath, srcRoot }) {
  const srcRootNative = toNativePath(srcRoot);
  const fileNative = toNativePath(filePath);
  const uiRoot = path.resolve(srcRootNative, ...UI_ROOT_SEGMENTS);

  if (isInsideOrEqual(uiRoot, fileNative)) {
    const parts = toPosixPath(path.relative(uiRoot, fileNative)).split("/");
    if (parts.length === 1) {
      return parts[0] === "index.ts"
        ? null
        : "Only index.ts may live directly under suryoye-ui (ADR-021)";
    }
    return UI_GROUP_DIRS.has(parts[0])
      ? null
      : `Unknown suryoye-ui group "${parts[0]}" (ADR-021); use ${[...UI_GROUP_DIRS].join(", ")}`;
  }

  const isFeatureFile = isInsideOrEqual(path.resolve(srcRootNative, "features"), fileNative);
  if (
    isFeatureFile &&
    /^index\.(ts|tsx|js|jsx|mjs|cjs|mts|cts)$/i.test(path.basename(fileNative))
  ) {
    return "Forbidden barrel inside features/ (AGENTS.md)";
  }
  return null;
}

/**
 * Finds SQL text that reaches Drizzle as a plain string: `sql.raw()`, or a string, template, or
 * variable passed straight to `db.run()` and its siblings, which Drizzle wraps in `sql.raw()`.
 */
export function hasUntypedDrizzleSql(sourceText) {
  return (
    /\bsql\.raw\s*\(/.test(sourceText) ||
    /\b(?:db|tx)\.(?:run|all|get|values)\(\s*(?:["'`]|[\w$.]+\s*[,)])/.test(sourceText)
  );
}
