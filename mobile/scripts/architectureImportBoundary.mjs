import path from "node:path";
import ts from "typescript";

const UI_PUBLIC_ALIAS = "@suryoye-ui";
const UI_ROOT_SEGMENTS = ["components", "suryoye-ui"];
const PROTECTED_LOWER_LAYER_SEGMENTS = [
  ["core"],
  ["engine"],
  ["store"],
  ["hooks"],
  ["theme"],
  ["db"],
  ["features", "feedback", "engine"],
];

export function toPosixPath(value) {
  return value.replace(/\\/g, "/");
}

function toNativePath(value) {
  return path.resolve(toPosixPath(value));
}

function isInsideOrEqual(dir, target) {
  const rel = path.relative(dir, target);
  if (rel === "") return true;
  if (path.isAbsolute(rel)) return false;
  return rel !== ".." && !rel.startsWith(`..${path.sep}`);
}

function isUiBarrelTarget(target, uiRoot) {
  if (!isInsideOrEqual(uiRoot, target)) return false;
  const rel = toPosixPath(path.relative(uiRoot, target));
  return rel === "" || rel === "index" || /^index\.(ts|tsx|js|jsx|mjs|cjs)$/.test(rel);
}

function isProtectedLowerLayer(filePath, srcRoot) {
  return PROTECTED_LOWER_LAYER_SEGMENTS.some((segments) =>
    isInsideOrEqual(path.resolve(srcRoot, ...segments), filePath)
  );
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
  if (!node) return null;
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
    return node.text;
  }
  return null;
}

export function extractModuleSpecifiers(sourceText, fileName) {
  const sourceFile = ts.createSourceFile(
    fileName,
    sourceText,
    ts.ScriptTarget.Latest,
    true,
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
    } else if (ts.isImportEqualsDeclaration(node)) {
      const reference = node.moduleReference;
      if (ts.isExternalModuleReference(reference)) {
        specifier = getLiteralText(reference.expression);
      }
    } else if (ts.isCallExpression(node)) {
      const isRequireCall = ts.isIdentifier(node.expression) && node.expression.text === "require";
      const isDynamicImport = node.expression.kind === ts.SyntaxKind.ImportKeyword;
      if ((isRequireCall || isDynamicImport) && node.arguments.length > 0) {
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
  const uiRoot = path.resolve(srcRootNative, ...UI_ROOT_SEGMENTS);
  const fileNative = toNativePath(filePath);
  const normalizedSpecifier = toPosixPath(specifier);

  const isUiFile = isInsideOrEqual(uiRoot, fileNative);
  const isUiIndexFile = fileNative === path.resolve(uiRoot, "index.ts");

  const aliasExact = normalizedSpecifier === UI_PUBLIC_ALIAS;
  const aliasSubpath = normalizedSpecifier.startsWith(`${UI_PUBLIC_ALIAS}/`);
  const usesSrcAlias = normalizedSpecifier.startsWith("@/");
  const isRelative =
    normalizedSpecifier === "." ||
    normalizedSpecifier === ".." ||
    normalizedSpecifier.startsWith("./") ||
    normalizedSpecifier.startsWith("../");

  let resolvedTarget = null;
  if (usesSrcAlias) {
    resolvedTarget = path.resolve(srcRootNative, normalizedSpecifier.slice(2));
  } else if (isRelative) {
    resolvedTarget = path.resolve(path.dirname(fileNative), normalizedSpecifier);
  }

  if (isUiFile) {
    if (isUiIndexFile) return null;

    if (aliasExact || aliasSubpath) {
      return `UI files must not import the public alias "${specifier}"; use a direct relative import to the concrete sibling or group component.`;
    }
    if (
      usesSrcAlias &&
      resolvedTarget !== null &&
      isInsideOrEqual(uiRoot, resolvedTarget)
    ) {
      return `UI files must not reach the UI map via "${specifier}"; use a direct relative import to the concrete sibling or group component.`;
    }
    if (isRelative && resolvedTarget !== null && isUiBarrelTarget(resolvedTarget, uiRoot)) {
      return `UI files (except index.ts) must not import the UI barrel via "${specifier}"; import the concrete sibling or group component instead.`;
    }
    return null;
  }

  const targetsUiMap =
    aliasExact ||
    aliasSubpath ||
    (resolvedTarget !== null && isInsideOrEqual(uiRoot, resolvedTarget));

  if (!targetsUiMap) return null;

  if (isProtectedLowerLayer(fileNative, srcRootNative)) {
    return `Lower-layer modules must not import Suryoye UI components (back-import cycle risk): "${specifier}".`;
  }
  if (aliasExact) return null;
  return `Suryoye UI must only be imported via the exact "${UI_PUBLIC_ALIAS}" alias outside src/components/suryoye-ui (found "${specifier}").`;
}
