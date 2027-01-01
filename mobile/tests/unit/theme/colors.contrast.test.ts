import fs from "node:fs";
import path from "node:path";
import { HERO_CTA_VEIL_ALPHA } from "../../../src/features/dashboard/components/heroCardStyles";
import { LEVEL_TIERS } from "../../../src/engine/levels";
import { resolveNoticeBoxColors, resolvePillColors } from "@suryoye-ui";
import { buildSuryoyeTheme, ThemeMode } from "../../../src/theme/colors";
import { contrastRatio, parseColorOver } from "../../helpers/contrast";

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

  test("the olive stays readable: face >= 4.5:1 on the fruit, leaves >= 3:1 on the page", () => {
    expect(contrastRatio(theme.onSaffron, theme.oliveFruit)).toBeGreaterThanOrEqual(
      WCAG_AA_TEXT_RATIO
    );
    expect(contrastRatio(theme.oliveIndicator, theme.background)).toBeGreaterThanOrEqual(
      WCAG_AA_NON_TEXT_RATIO
    );
    expect(
      contrastRatio(buildSuryoyeTheme("dark").oliveIndicator, theme.celebrationBackdrop)
    ).toBeGreaterThanOrEqual(WCAG_AA_NON_TEXT_RATIO);
  });

  test("the hero lava keeps both inks >= 4.5:1, and full ink on the letter tiles", () => {
    // The two tints must differ clearly, or the drifting blobs cannot be seen.
    expect(contrastRatio(theme.heroLavaDeep, theme.heroLavaWarm)).toBeGreaterThanOrEqual(2.3);
    for (const lava of [theme.heroLavaDeep, theme.heroLavaWarm]) {
      expect(contrastRatio(theme.onPrimary, lava)).toBeGreaterThanOrEqual(WCAG_AA_TEXT_RATIO);
      expect(
        contrastRatio(compositeToHex(theme.onPrimaryMuted, lava), lava)
      ).toBeGreaterThanOrEqual(WCAG_AA_TEXT_RATIO);
      // The script lesson tiles are a 14% veil of onSolid over whatever lies behind them.
      const tile = compositeToHex("rgba(252, 251, 247, 0.14)", lava);
      expect(contrastRatio(theme.onSolid, tile)).toBeGreaterThanOrEqual(WCAG_AA_TEXT_RATIO);
    }
  });

  test("white button text stays >= 4.5:1 on the dark hero veil", () => {
    const rgb = [1, 3, 5].map((i) => parseInt(theme.celebrationBackdrop.slice(i, i + 2), 16));
    const lavas = [theme.heroLavaDeep, theme.heroLavaWarm, theme.heroLavaClayWarm];
    for (const behind of [theme.primary, theme.terracotta, ...lavas]) {
      const veil = compositeToHex(`rgba(${rgb.join(", ")}, ${HERO_CTA_VEIL_ALPHA})`, behind);
      expect(contrastRatio(theme.onSolid, veil)).toBeGreaterThanOrEqual(WCAG_AA_TEXT_RATIO);
      // Darker than what lies behind it, never a white wash.
      expect(contrastRatio(theme.onSolid, veil)).toBeGreaterThan(
        contrastRatio(theme.onSolid, behind)
      );
    }
  });

  test("the terracotta lava keeps the remediation card readable", () => {
    const veilOf = (ink: string, alpha: number, behind: string) =>
      compositeToHex(
        `rgba(${[1, 3, 5].map((i) => parseInt(ink.slice(i, i + 2), 16)).join(", ")}, ${alpha})`,
        behind
      );
    for (const lava of [theme.heroLavaClayDeep, theme.heroLavaClayWarm]) {
      expect(contrastRatio(theme.onTerracotta, lava)).toBeGreaterThanOrEqual(WCAG_AA_TEXT_RATIO);
      expect(
        contrastRatio(compositeToHex(theme.onTerracottaMuted, lava), lava)
      ).toBeGreaterThanOrEqual(WCAG_AA_TEXT_RATIO);
      // The locked step number sits on a dark veil, which a light lava cannot wash out.
      expect(
        contrastRatio(theme.onSolid, veilOf(theme.celebrationBackdrop, 0.24, lava))
      ).toBeGreaterThanOrEqual(WCAG_AA_TEXT_RATIO);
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
      [theme.onSolid, theme.primary],
      [theme.onSolid, theme.terracotta],
      [theme.onSolid, theme.olive],
      [theme.onSolid, theme.error],
      [theme.onSolidMuted, theme.primary],
      [theme.onSolidMuted, theme.terracotta],
      [theme.onSolidMuted, theme.olive],
      [theme.onSolidMuted, theme.error],
      [theme.onSaffronInk, theme.onSaffron],
    ] as const;

    for (const [fg, bg] of pairs) {
      expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(WCAG_AA_TEXT_RATIO);
    }

    const translucent = resolvePillColors("solidTranslucent", theme);
    for (const heroBg of [theme.olive, theme.primary, theme.terracotta, theme.error]) {
      const composited = compositeToHex(translucent.bg, heroBg);
      expect(contrastRatio(translucent.text, composited)).toBeGreaterThanOrEqual(
        WCAG_AA_TEXT_RATIO
      );
    }
  });

  test("graphical indicator and border tokens achieve >= 3.0:1 on neutral surfaces", () => {
    const indicators = [
      theme.goldBorder,
      theme.saffronIndicator,
      theme.oliveIndicator,
      theme.primaryIndicator,
      theme.switchTrackOff,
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

  test("progress fills achieve >= 3.0:1 on the tracks they are used with", () => {
    const pairs = [
      ["primary on border", theme.primaryIndicator, theme.border],
      ["primary on borderStrong", theme.primaryIndicator, theme.borderStrong],
      ["primary on surface", theme.primaryIndicator, theme.surface],
      ["olive on borderStrong", theme.oliveIndicator, theme.borderStrong],
      ["olive on surface", theme.oliveIndicator, theme.surface],
      // Saffron fails on borderStrong in light mode, so it always gets a surface track.
      ["saffron on surface", theme.saffronIndicator, theme.surface],
    ] as const;
    for (const [name, fill, track] of pairs) {
      const ratio = contrastRatio(fill, track);
      expect([name, ratio >= WCAG_AA_NON_TEXT_RATIO]).toEqual([name, true]);
    }
  });

  test("locked card textMuted achieves >= 4.5:1 on disabledSurface", () => {
    expect(contrastRatio(theme.textMuted, theme.disabledSurface)).toBeGreaterThanOrEqual(
      WCAG_AA_TEXT_RATIO
    );
  });

  test("primaryIndicator ring achieves >= 3:1 inside and outside a primarySoft control", () => {
    for (const surface of [theme.background, theme.surface, theme.surfaceElevated]) {
      const inside = compositeToHex(theme.primarySoft, surface);
      for (const adjacent of [inside, surface]) {
        expect(contrastRatio(theme.primaryIndicator, adjacent)).toBeGreaterThanOrEqual(
          WCAG_AA_NON_TEXT_RATIO
        );
      }
    }
  });

  test("active navigation pill primaryText achieves >= 4.5:1 on primarySoft over surfaceElevated", () => {
    const compositedPillBg = compositeToHex(theme.primarySoft, theme.surfaceElevated);
    expect(contrastRatio(theme.primaryText, compositedPillBg)).toBeGreaterThanOrEqual(
      WCAG_AA_TEXT_RATIO
    );
  });

  test("containerless XpGainToast goldText achieves >= 4.5:1 on background and surfaceElevated", () => {
    expect(contrastRatio(theme.goldText, theme.background)).toBeGreaterThanOrEqual(
      WCAG_AA_TEXT_RATIO
    );
    expect(contrastRatio(theme.goldText, theme.surfaceElevated)).toBeGreaterThanOrEqual(
      WCAG_AA_TEXT_RATIO
    );
  });

  test("Pill error tone, failedBanner, and ExamWarningBanner errorText achieve >= 4.5:1", () => {
    expect(contrastRatio(theme.errorText, theme.surfaceElevated)).toBeGreaterThanOrEqual(
      WCAG_AA_TEXT_RATIO
    );
    const failedBannerBg = compositeToHex(theme.terracottaSoft, theme.surfaceElevated);
    expect(contrastRatio(theme.errorText, failedBannerBg)).toBeGreaterThanOrEqual(
      WCAG_AA_TEXT_RATIO
    );
    const failedBannerOnSurface = compositeToHex(theme.terracottaSoft, theme.surface);
    expect(contrastRatio(theme.errorText, failedBannerOnSurface)).toBeGreaterThanOrEqual(
      WCAG_AA_TEXT_RATIO
    );
  });

  test("switch track and thumb tokens meet >= 3.0:1 non-text contrast", () => {
    expect(contrastRatio(theme.onPrimary, theme.primary)).toBeGreaterThanOrEqual(
      WCAG_AA_NON_TEXT_RATIO
    );
    for (const cardSurface of [theme.surface, theme.surfaceElevated]) {
      expect(contrastRatio(theme.switchTrackOff, cardSurface)).toBeGreaterThanOrEqual(
        WCAG_AA_NON_TEXT_RATIO
      );
    }
  });
});

describe.each<ThemeMode>(["light", "dark"])(
  "Soft tint badges (%s) WCAG 2.1 AA contrast",
  (mode) => {
    test("textMuted and foreground tokens achieve >= 4.5:1 on soft tinted surfaces", () => {
      const theme = buildSuryoyeTheme(mode);
      const goldSoftOnSurface = compositeToHex(theme.goldSoft, theme.surface);
      const terracottaSoftOnSurface = compositeToHex(theme.terracottaSoft, theme.surface);
      const primarySoftOnSurface = compositeToHex(theme.primarySoft, theme.surface);
      const oliveSoftOnSurface = compositeToHex(theme.oliveSoft, theme.surface);
      const oliveSoftOnBackground = compositeToHex(theme.oliveSoft, theme.background);
      const oliveSoftOnElevated = compositeToHex(theme.oliveSoft, theme.surfaceElevated);

      expect(contrastRatio(theme.textMuted, goldSoftOnSurface)).toBeGreaterThanOrEqual(
        WCAG_AA_TEXT_RATIO
      );
      expect(contrastRatio(theme.textMuted, terracottaSoftOnSurface)).toBeGreaterThanOrEqual(
        WCAG_AA_TEXT_RATIO
      );
      expect(contrastRatio(theme.goldText, goldSoftOnSurface)).toBeGreaterThanOrEqual(
        WCAG_AA_TEXT_RATIO
      );
      expect(contrastRatio(theme.saffronText, goldSoftOnSurface)).toBeGreaterThanOrEqual(
        WCAG_AA_TEXT_RATIO
      );
      expect(contrastRatio(theme.warningText, goldSoftOnSurface)).toBeGreaterThanOrEqual(
        WCAG_AA_TEXT_RATIO
      );
      expect(contrastRatio(theme.terracottaText, terracottaSoftOnSurface)).toBeGreaterThanOrEqual(
        WCAG_AA_TEXT_RATIO
      );
      expect(contrastRatio(theme.primaryText, primarySoftOnSurface)).toBeGreaterThanOrEqual(
        WCAG_AA_TEXT_RATIO
      );
      expect(contrastRatio(theme.oliveText, oliveSoftOnSurface)).toBeGreaterThanOrEqual(
        WCAG_AA_TEXT_RATIO
      );
      expect(contrastRatio(theme.oliveText, oliveSoftOnBackground)).toBeGreaterThanOrEqual(
        WCAG_AA_TEXT_RATIO
      );
      expect(contrastRatio(theme.oliveText, oliveSoftOnElevated)).toBeGreaterThanOrEqual(
        WCAG_AA_TEXT_RATIO
      );
    });

    // neutral and info keep a quiet decorative border: their text carries the meaning.
    test("status NoticeBox borders reach >= 3.0:1 against both sides on every base surface", () => {
      const theme = buildSuryoyeTheme(mode);
      for (const tone of ["success", "warning", "error"] as const) {
        const colors = resolveNoticeBoxColors(tone, theme);
        for (const base of [theme.background, theme.surface, theme.surfaceElevated]) {
          for (const side of [base, compositeToHex(colors.background, base)]) {
            expect(contrastRatio(colors.border, side)).toBeGreaterThanOrEqual(
              WCAG_AA_NON_TEXT_RATIO
            );
          }
        }
      }
    });

    test("NoticeBox tones achieve >= 4.5:1 title and body contrast over background and surfaceElevated", () => {
      const theme = buildSuryoyeTheme(mode);
      const tones = ["neutral", "info", "success", "warning", "error"] as const;

      for (const tone of tones) {
        const colors = resolveNoticeBoxColors(tone, theme);
        for (const baseBg of [theme.background, theme.surfaceElevated]) {
          const composited = colors.background.startsWith("rgb")
            ? compositeToHex(colors.background, baseBg)
            : colors.background;
          expect(contrastRatio(colors.title, composited)).toBeGreaterThanOrEqual(
            WCAG_AA_TEXT_RATIO
          );
          expect(contrastRatio(colors.body, composited)).toBeGreaterThanOrEqual(WCAG_AA_TEXT_RATIO);
        }
      }
    });
  }
);

describe("Level tiers WCAG 2.1 AA contrast", () => {
  test("level tier primary and secondary colors meet contrast thresholds", () => {
    const light = buildSuryoyeTheme("light");
    const dark = buildSuryoyeTheme("dark");

    for (const tier of LEVEL_TIERS) {
      expect(contrastRatio(tier.primaryColor, light.background)).toBeGreaterThanOrEqual(
        WCAG_AA_TEXT_RATIO
      );
      expect(contrastRatio(tier.primaryColor, light.surface)).toBeGreaterThanOrEqual(
        WCAG_AA_TEXT_RATIO
      );
      expect(contrastRatio(tier.secondaryColor, light.celebrationBackdrop)).toBeGreaterThanOrEqual(
        WCAG_AA_TEXT_RATIO
      );
      expect(contrastRatio(tier.secondaryColor, dark.surface)).toBeGreaterThanOrEqual(
        WCAG_AA_TEXT_RATIO
      );
      expect(contrastRatio(light.onGold, tier.secondaryColor)).toBeGreaterThanOrEqual(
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

  test("forbids raw fill tokens (primary/terracotta/olive/success/error) as text/icon/tint color", () => {
    const forbiddenRe =
      /\b(?:color|tabBarActiveTintColor|tabBarInactiveTintColor|tintColor)\s*(?::|=)\s*\{?[^}\n]*\btheme\.(?:primary|terracotta|olive|success|error)\b(?!Text|Soft)/;
    const violations: string[] = [];

    for (const filePath of sourceFiles) {
      if (filePath.endsWith(path.join("theme", "colors.ts"))) continue;
      const lines = fs.readFileSync(filePath, "utf8").split(/\r?\n/);
      lines.forEach((line, idx) => {
        if (!forbiddenRe.test(line)) return;
        const prevLine = lines[idx - 1] ?? "";
        const prev2Line = lines[idx - 2] ?? "";
        if (
          line.includes("contrast-allow: white-pill") ||
          prevLine.includes("contrast-allow: white-pill") ||
          prev2Line.includes("contrast-allow: white-pill")
        ) {
          return;
        }
        const rel = path.relative(srcRoot, filePath).replace(/\\/g, "/");
        violations.push(`${rel}:${idx + 1}: ${line.trim()}`);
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

test("reading, story and dictionary borders use indicator tokens instead of raw fills", () => {
  const srcRoot = path.resolve(__dirname, "../../../src/features");
  const offenders = ["reading", "chapter-story", "dictionary"]
    .flatMap((feature) => walkSourceFiles(path.join(srcRoot, feature)))
    // The selected letter there is a solid fill, and its border matches that fill.
    .filter((file) => !file.endsWith("AlphabetPickerModal.tsx"))
    .filter((file) =>
      /border(Left)?Color:[^,}]*theme\.(primary|olive)\b/.test(fs.readFileSync(file, "utf8"))
    );
  expect(offenders).toEqual([]);
});
