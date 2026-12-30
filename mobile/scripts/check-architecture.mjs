import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  checkSourceFilePlacement,
  checkUiImportBoundary,
  extractModuleSpecifiers,
  hasUntypedDrizzleSql,
} from "./architectureImportBoundary.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const mobileRoot = path.resolve(__dirname, "..");
const srcRoot = path.join(mobileRoot, "src");
const appRoot = path.join(mobileRoot, "app");
const uiRoot = path.join(srcRoot, "components", "suryoye-ui");

const MAX_LINES = 1000;
const ALLOWED_RAW_SQLITE_FILES = new Set([
  path.join(srcRoot, "db", "client.ts"),
  path.join(srcRoot, "db", "client.web.ts"),
]);
const ALLOWED_DIRECT_HAPTICS_FILES = new Set([
  path.join(srcRoot, "core", "utils", "hapticsUtils.ts"),
]);

const FORBIDDEN_PACKAGES = ["nativewind", "tailwindcss", "react-native-mmkv"];

function stripComments(content) {
  return content.replace(
    /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\/\/[^\n]*|\/\*[\s\S]*?\*\//g,
    (match) => (match.startsWith("/") ? "" : match)
  );
}

function matchesModule(specifier, moduleName, caseInsensitive = false) {
  const spec = caseInsensitive ? specifier.toLowerCase() : specifier;
  const target = caseInsensitive ? moduleName.toLowerCase() : moduleName;
  return spec === target || spec.startsWith(`${target}/`);
}

function walkFiles(dir, results = []) {
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(fullPath, results);
    } else if (/\.(ts|tsx|js|jsx|mjs|cjs|mts|cts)$/.test(entry.name)) {
      results.push(fullPath);
    }
  }
  return results;
}

const errors = [];

// 1. Check package.json for forbidden dependencies
const pkgJson = JSON.parse(fs.readFileSync(path.join(mobileRoot, "package.json"), "utf8"));
const allDeps = {
  ...(pkgJson.dependencies ?? {}),
  ...(pkgJson.devDependencies ?? {}),
};
for (const pkg of FORBIDDEN_PACKAGES) {
  if (pkg in allDeps) {
    errors.push(`Forbidden dependency found in mobile/package.json: "${pkg}" (see AGENTS.md)`);
  }
}

// 2. Forbid sub-barrels inside src/components/suryoye-ui/*/ (ADR-021)
if (fs.existsSync(uiRoot)) {
  for (const entry of fs.readdirSync(uiRoot, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    for (const filePath of walkFiles(path.join(uiRoot, entry.name))) {
      const base = path.basename(filePath);
      if (/^index\.(ts|tsx|js|jsx|mjs|cjs|mts|cts)$/i.test(base)) {
        const relPath = path.relative(mobileRoot, filePath).replace(/\\/g, "/");
        errors.push(`Forbidden sub-barrel inside suryoye-ui (ADR-021): ${relPath}`);
      }
    }
  }
}

// 3. Single-pass scan over mobile/src/ (and mobile/app/ if present)
const sourceFiles = [...walkFiles(srcRoot), ...walkFiles(appRoot)];
for (const filePath of sourceFiles) {
  const relPath = path.relative(mobileRoot, filePath).replace(/\\/g, "/");
  const content = fs.readFileSync(filePath, "utf8");
  const stripped = stripComments(content);
  const lineCount = content.split(/\r?\n/).length;

  const placementError = checkSourceFilePlacement({ filePath, srcRoot });
  if (placementError) {
    errors.push(`${placementError}: ${relPath}`);
  }

  if (lineCount > MAX_LINES) {
    errors.push(`File exceeds ${MAX_LINES} LOC limit (${lineCount} lines): ${relPath}`);
  }

  if (!ALLOWED_RAW_SQLITE_FILES.has(filePath) && /\bgetRawSqlite\s*\(/.test(stripped)) {
    errors.push(`Forbidden getRawSqlite() usage outside client*.ts: ${relPath}`);
  }

  if (hasUntypedDrizzleSql(stripped)) {
    errors.push(`Forbidden SQL string for Drizzle (use sql tags with schema columns): ${relPath}`);
  }

  for (const { specifier, line } of extractModuleSpecifiers(content, filePath)) {
    if (!ALLOWED_RAW_SQLITE_FILES.has(filePath) && matchesModule(specifier, "expo-sqlite")) {
      errors.push(
        `${relPath}:${line} Forbidden direct expo-sqlite import outside client*.ts: "${specifier}"`
      );
    }

    if (!ALLOWED_DIRECT_HAPTICS_FILES.has(filePath) && matchesModule(specifier, "expo-haptics")) {
      errors.push(
        `${relPath}:${line} Forbidden direct expo-haptics import outside hapticsUtils.ts: "${specifier}"`
      );
    }

    for (const pkg of FORBIDDEN_PACKAGES) {
      if (matchesModule(specifier, pkg, true)) {
        errors.push(`${relPath}:${line} Forbidden import "${pkg}" found ("${specifier}")`);
      }
    }

    const boundaryError = checkUiImportBoundary({ filePath, specifier, srcRoot });
    if (boundaryError) {
      errors.push(`${relPath}:${line} ${boundaryError}`);
    }
  }
}

// 4. Enforce Suryoye UI import boundaries across tests
const testFiles = walkFiles(path.join(mobileRoot, "tests"));
for (const filePath of testFiles) {
  const relPath = path.relative(mobileRoot, filePath).replace(/\\/g, "/");
  const content = fs.readFileSync(filePath, "utf8");
  for (const { specifier, line } of extractModuleSpecifiers(content, filePath)) {
    const boundaryError = checkUiImportBoundary({ filePath, specifier, srcRoot });
    if (boundaryError) {
      errors.push(`${relPath}:${line} ${boundaryError}`);
    }
  }
}

if (errors.length > 0) {
  console.error("Architecture check failed (AGENTS.md invariants):");
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

console.log(
  `Architecture check passed (${sourceFiles.length} source files, ${testFiles.length} test files verified).`
);
