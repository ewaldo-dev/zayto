import fs from "node:fs";
import path from "node:path";
import { LEVEL_TIERS } from "../../../src/engine/levels";
import { buildSuryoyeTheme, ThemeMode } from "../../../src/theme/colors";
import { contrastRatio, parseColorOver } from "../../../src/theme/contrast";

const WCAG_AA_TEXT_RATIO = 4.5;
const WCAG_AA_NON_TEXT_RATIO = 3.0;

function compositeToHex(fgRgba: string, bgHex: string): string {
  const [r, g, b] = parseColorOver(fgRgba, bgHex);
  return `#${[r, g, b].map((c) => c.toString(16).padStart(2, "0")).join("")}`;
}

function walkSourceFiles(dir: string, acc: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkSourceFiles(full, acc);
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      acc.push(full);
    }
  }
  return acc;
}

describe.each<ThemeMode>(["light", "dark"])("SuryoyeTheme (%s) WCAG 2.1 AA contrast", (mode) => {
  const theme = buildSuryoyeTheme(mode);
  const neutralSurfaces = [
    ["background", theme.background],
    ["surface", theme.surface],
    ["surfaceElevated", theme.surfaceElevated],
  ] as const;

  const textTokens = [
    ["textPrimary", theme.textPrimary],
    ["textSecondary", theme.textSecondary],
    ["textMuted", theme.textMuted],
    ["primaryText", theme.primaryText],
    ["goldText", theme.goldText],
    ["saffronText", theme.saffronText],
    ["terracottaText", theme.terracottaText],
    ["oliveText", theme.oliveText],
    ["successText", theme.successText],
    ["warningText", theme.warningText],
    ["errorText", theme.errorText],
  ] as const;

  test.each(textTokens)("%s achieves >= 4.5:1 on all neutral surfaces", (_name, fg) => {
    for (const [, bg] of neutralSurfaces) {
      expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(WCAG_AA_TEXT_RATIO);
    }
  });

  test("on* and on*Muted inks achieve >= 4.5:1 on matching solid fills", () => {
    const pairs = [
      [theme.onPrimary, theme.primary],
      [theme.onPrimaryMuted, theme.primary],
      [theme.onGold, theme.gold],
      [theme.onSaffron, theme.saffron],
      [theme.onSaffronMuted, theme.saffron],
      [theme.onTerracotta, theme.terracotta],
      [theme.onTerracottaMuted, theme.terracotta],
      [theme.onOlive, theme.olive],
      [theme.onSuccess, theme.success],
      [theme.onWarning, theme.warning],
      [theme.onError, theme.error],
    ] as const;

    for (const [fg, bg] of pairs) {
      expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(WCAG_AA_TEXT_RATIO);
    }
  });

  test("graphical indicator and border tokens achieve >= 3.0:1 on neutral surfaces", () => {
    const indicators = [
      theme.goldBorder,
      theme.saffronIndicator,
      theme.primaryText,
      theme.terracottaText,
      theme.oliveText,
      theme.successText,
      theme.errorText,
    ];

    for (const fg of indicators) {
      for (const [, bg] of neutralSurfaces) {
        expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(WCAG_AA_NON_TEXT_RATIO);
      }
    }
  });
});

describe("Soft tint badges and level tiers WCAG 2.1 AA contrast", () => {
  test("light textMuted and foreground tokens achieve >= 4.5:1 on soft tinted surfaces", () => {
    const light = buildSuryoyeTheme("light");
    const goldSoftOnSurface = compositeToHex(light.goldSoft, light.surface);
    const terracottaSoftOnSurface = compositeToHex(light.terracottaSoft, light.surface);
    const primarySoftOnSurface = compositeToHex(light.primarySoft, light.surface);
    const oliveSoftOnSurface = compositeToHex(light.oliveSoft, light.surface);

    expect(contrastRatio(light.textMuted, goldSoftOnSurface)).toBeGreaterThanOrEqual(
      WCAG_AA_TEXT_RATIO
    );
    expect(contrastRatio(light.textMuted, terracottaSoftOnSurface)).toBeGreaterThanOrEqual(
      WCAG_AA_TEXT_RATIO
    );
    expect(contrastRatio(light.goldText, goldSoftOnSurface)).toBeGreaterThanOrEqual(
      WCAG_AA_TEXT_RATIO
    );
    expect(contrastRatio(light.saffronText, goldSoftOnSurface)).toBeGreaterThanOrEqual(
      WCAG_AA_TEXT_RATIO
    );
    expect(contrastRatio(light.warningText, goldSoftOnSurface)).toBeGreaterThanOrEqual(
      WCAG_AA_TEXT_RATIO
    );
    expect(contrastRatio(light.terracottaText, terracottaSoftOnSurface)).toBeGreaterThanOrEqual(
      WCAG_AA_TEXT_RATIO
    );
    expect(contrastRatio(light.primaryText, primarySoftOnSurface)).toBeGreaterThanOrEqual(
      WCAG_AA_TEXT_RATIO
    );
    expect(contrastRatio(light.oliveText, oliveSoftOnSurface)).toBeGreaterThanOrEqual(
      WCAG_AA_TEXT_RATIO
    );
  });

  test("level tier primary and secondary colors meet contrast thresholds", () => {
    const light = buildSuryoyeTheme("light");
    const levelModalBackdrop = compositeToHex("rgba(18, 14, 12, 0.93)", light.background);

    for (const tier of LEVEL_TIERS) {
      expect(contrastRatio(tier.primaryColor, light.background)).toBeGreaterThanOrEqual(
        WCAG_AA_TEXT_RATIO
      );
      expect(contrastRatio(tier.primaryColor, light.surface)).toBeGreaterThanOrEqual(
        WCAG_AA_TEXT_RATIO
      );
      expect(contrastRatio(tier.secondaryColor, levelModalBackdrop)).toBeGreaterThanOrEqual(
        WCAG_AA_TEXT_RATIO
      );
      expect(contrastRatio("#1C1815", tier.secondaryColor)).toBeGreaterThanOrEqual(
        WCAG_AA_TEXT_RATIO
      );
    }
  });
});

describe("Static source guard against low-contrast accent usage", () => {
  const srcRoot = path.resolve(__dirname, "../../../src");
  const sourceFiles = walkSourceFiles(srcRoot);

  test("forbids raw theme.saffron, theme.gold, or theme.warning as text/icon color", () => {
    const forbiddenRe = /\bcolor\s*(?::|=)\s*\{?\s*theme\.(?:saffron|gold|warning)\b/;
    const violations: string[] = [];

    for (const filePath of sourceFiles) {
      if (filePath.endsWith(path.join("theme", "colors.ts"))) continue;
      const content = fs.readFileSync(filePath, "utf8");
      const lines = content.split(/\r?\n/);
      lines.forEach((line, idx) => {
        if (forbiddenRe.test(line)) {
          const rel = path.relative(srcRoot, filePath).replace(/\\/g, "/");
          violations.push(`${rel}:${idx + 1}: ${line.trim()}`);
        }
      });
    }

    expect(violations).toEqual([]);
  });

  test("forbids white foreground directly on theme.saffron background", () => {
    const violations: string[] = [];

    for (const filePath of sourceFiles) {
      const lines = fs.readFileSync(filePath, "utf8").split(/\r?\n/);
      for (let i = 0; i < lines.length; i++) {
        if (!/backgroundColor\s*:\s*theme\.saffron\b/.test(lines[i])) continue;
        const nextLines = lines.slice(i, i + 4).join("\n");
        if (/color\s*(?::|=)\s*\{?\s*["']#(?:fff|ffffff)["']/i.test(nextLines)) {
          const rel = path.relative(srcRoot, filePath).replace(/\\/g, "/");
          violations.push(`${rel}:${i + 1}: ${lines[i].trim()}`);
        }
      }
    }

    expect(violations).toEqual([]);
  });
});
