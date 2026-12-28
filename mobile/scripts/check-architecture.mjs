import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  checkUiImportBoundary,
  extractModuleSpecifiers,
} from "./architectureImportBoundary.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const mobileRoot = path.resolve(__dirname, "..");
const srcRoot = path.join(mobileRoot, "src");
const appRoot = path.join(mobileRoot, "app");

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

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function hasModuleImport(strippedContent, moduleName, caseInsensitive = false) {
  const escaped = escapeRegExp(moduleName);
  const pattern = `(?:\\bfrom\\s+["']${escaped}["']|\\bimport\\s+["']${escaped}["']|\\bimport\\s*\\(\\s*["']${escaped}["']\\s*\\)|\\brequire\\s*\\(\\s*["']${escaped}["']\\s*\\))`;
  return new RegExp(pattern, caseInsensitive ? "i" : "").test(strippedContent);
}

function walkFiles(dir, results = []) {
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(fullPath, results);
    } else if (/\.(ts|tsx|js|jsx)$/.test(entry.name)) {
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

// 2. Scan mobile/src/ (and mobile/app/ if present) for architectural invariants
const sourceFiles = [...walkFiles(srcRoot), ...walkFiles(appRoot)];
for (const filePath of sourceFiles) {
  const relPath = path.relative(mobileRoot, filePath).replace(/\\/g, "/");
  const content = fs.readFileSync(filePath, "utf8");
  const stripped = stripComments(content);
  const lineCount = content.split(/\r?\n/).length;

  if (lineCount > MAX_LINES) {
    errors.push(`File exceeds ${MAX_LINES} LOC limit (${lineCount} lines): ${relPath}`);
  }

  if (!ALLOWED_RAW_SQLITE_FILES.has(filePath) && /\bgetRawSqlite\s*\(/.test(stripped)) {
    errors.push(`Forbidden getRawSqlite() usage outside client*.ts: ${relPath}`);
  }

  if (!ALLOWED_RAW_SQLITE_FILES.has(filePath) && hasModuleImport(stripped, "expo-sqlite")) {
    errors.push(`Forbidden direct expo-sqlite import outside client*.ts: ${relPath}`);
  }

  if (!ALLOWED_DIRECT_HAPTICS_FILES.has(filePath) && hasModuleImport(stripped, "expo-haptics")) {
    errors.push(`Forbidden direct expo-haptics import outside hapticsUtils.ts: ${relPath}`);
  }

  if (/\bsql\.raw\s*\(/.test(stripped)) {
    errors.push(`Forbidden Drizzle sql.raw() usage (use parameterized sql tags): ${relPath}`);
  }

  for (const pkg of FORBIDDEN_PACKAGES) {
    if (hasModuleImport(stripped, pkg, true)) {
      errors.push(`Forbidden import "${pkg}" found in: ${relPath}`);
    }
  }
}

// 3. Enforce Suryoye UI import boundaries across src and tests
const boundaryFiles = [...sourceFiles, ...walkFiles(path.join(mobileRoot, "tests"))];
for (const filePath of boundaryFiles) {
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

console.log(`Architecture check passed (${sourceFiles.length} source files verified).`);
