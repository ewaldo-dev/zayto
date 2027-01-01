import fs from "node:fs";
import path from "node:path";
import * as ui from "@suryoye-ui";
import type {
  AudioIconButtonProps,
  BottomSheetProps,
  CircularProgressRingProps,
  GlassRimProps,
  LavaBackgroundProps,
  LavaTone,
  NoticeBoxColors,
  NoticeBoxProps,
  NoticeBoxTone,
  BottomDockProps,
  GlossaryWordDetailProps,
  IconButtonProps,
  NavRowCardAccent,
  NavRowCardProps,
  TabScreenHeaderProps,
  PillProps,
  PillTone,
  SectionHeaderProps,
  SectionHeaderVariant,
  SegmentedControlOption,
  SettingsActionRowProps,
  SettingsGearButtonProps,
  SettingsTextRowProps,
  SettingsToggleRowProps,
  SurfaceCardProps,
  SuryoyeButtonProps,
  SuryoyeButtonVariant,
} from "@suryoye-ui";

/** Building blocks of one shared component; screens use that component instead. */
const INTERNAL_MODULES = [
  "display/OliveBranchShapes",
  "display/OliveBurst",
  "display/OliveFigure",
  "display/OliveSeal",
  "layout/ScrollOverflowHint",
  "overlays/BottomSheetFrame",
];

/** Models behind those building blocks; also no single name of them belongs in the barrel. */
const INTERNAL_MODELS = [
  "display/oliveBranchModel",
  "display/oliveTimelineModel",
  "display/streakGrowthTimelines",
];

describe("@suryoye-ui public API", () => {
  test("exposes every pure UI component from the public barrel", () => {
    expect(ui.AudioIconButton).toBeDefined();
    expect(ui.BottomDock).toBeDefined();
    expect(ui.BottomSheet).toBeDefined();
    expect(ui.CircularProgressRing).toBeDefined();
    expect(ui.EmptyStateView).toBeDefined();
    expect(ui.FlowProgressHeader).toBeDefined();
    expect(ui.GlassRim).toBeDefined();
    expect(ui.GoalProgressCard).toBeDefined();
    expect(ui.IconButton).toBeDefined();
    expect(ui.KeyboardScrollSpacer).toBeDefined();
    expect(ui.LavaBackground).toBeDefined();
    expect(ui.LevelBadge).toBeDefined();
    expect(ui.LevelUpEmblem).toBeDefined();
    expect(ui.NavRowCard).toBeDefined();
    expect(ui.NoticeBox).toBeDefined();
    expect(ui.OliveBranchGrowth).toBeDefined();
    expect(ui.OliveCelebration).toBeDefined();
    expect(ui.OliveTwig).toBeDefined();
    expect(ui.OpenSettingsButton).toBeDefined();
    expect(ui.OptionSheet).toBeDefined();
    expect(ui.OptionSheetSection).toBeDefined();
    expect(ui.Pill).toBeDefined();
    expect(ui.PressableScale).toBeDefined();
    expect(ui.SettingsGearButton).toBeDefined();
    expect(ui.ResultHero).toBeDefined();
    expect(ui.ResultSummaryLayout).toBeDefined();
    expect(ui.ScreenTopBar).toBeDefined();
    expect(ui.SectionHeader).toBeDefined();
    expect(ui.SearchField).toBeDefined();
    expect(ui.SegmentedControl).toBeDefined();
    expect(ui.SessionTopBar).toBeDefined();
    expect(ui.SettingsActionRow).toBeDefined();
    expect(ui.SettingsRowGroup).toBeDefined();
    expect(ui.SettingsTextRow).toBeDefined();
    expect(ui.SettingsToggleRow).toBeDefined();
    expect(ui.SheetActionRow).toBeDefined();
    expect(ui.SheetHeader).toBeDefined();
    expect(ui.SheetOptionRow).toBeDefined();
    expect(ui.SmoothProgressBar).toBeDefined();
    expect(ui.StatusLine).toBeDefined();
    expect(ui.StreakTwigIcon).toBeDefined();
    expect(ui.SummaryStatTile).toBeDefined();
    expect(ui.SurfaceCard).toBeDefined();
    expect(ui.SuryoyeButton).toBeDefined();
    expect(ui.TabScreenHeader).toBeDefined();
    expect(ui.WordListRow).toBeDefined();
  });

  test("re-exports every .tsx file inside suryoye-ui subpackages except internal parts", () => {
    const uiRoot = path.resolve(__dirname, "../../../src/components/suryoye-ui");
    const indexSource = fs.readFileSync(path.join(uiRoot, "index.ts"), "utf8");
    const exportedPaths = new Set(
      Array.from(indexSource.matchAll(/export \* from ["']\.\/([^"']+)["']/g), (m) => m[1])
    );

    const tsxModules: string[] = [];
    for (const entry of fs.readdirSync(uiRoot, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      for (const file of fs.readdirSync(path.join(uiRoot, entry.name))) {
        if (file.endsWith(".tsx")) {
          tsxModules.push(`${entry.name}/${file.replace(/\.tsx$/, "")}`);
        }
      }
    }

    const allSources = Array.from(indexSource.matchAll(/from ["']\.\/([^"']+)["']/g), (m) => m[1]);
    const internal = [...INTERNAL_MODULES, ...INTERNAL_MODELS];
    expect(internal.filter((module) => allSources.includes(module))).toEqual([]);
    expect(tsxModules.sort()).toEqual([...exportedPaths, ...INTERNAL_MODULES].sort());
  });

  test("exposes representative helpers and keeps shell/error UI outside the barrel", () => {
    expect(ui.PILL_ICON_SIZE).toEqual({ xs: 11, sm: 13, md: 15 });
    expect(ui.resolveNoticeBoxColors).toBeDefined();
    expect(ui.resolvePillColors).toBeDefined();
    expect(ui.clampProgressPct).toBeDefined();
    expect(ui.computeKeyboardSpacerHeight).toBeDefined();
    expect("AppErrorView" in ui).toBe(false);
    expect("RootErrorBoundary" in ui).toBe(false);
    expect("RootErrorCatcher" in ui).toBe(false);
    expect("AudioErrorBanner" in ui).toBe(false);
    expect("LevelUpModal" in ui).toBe(false);
    expect("XpGainToast" in ui).toBe(false);
  });

  test("exposes public prop and variant types", () => {
    const typeSurface: {
      pillProps?: PillProps;
      pillTone?: PillTone;
      buttonProps?: SuryoyeButtonProps;
      buttonVariant?: SuryoyeButtonVariant;
      option?: SegmentedControlOption<string>;
      audioProps?: AudioIconButtonProps;
      iconButtonProps?: IconButtonProps;
      sheetProps?: BottomSheetProps;
      ringProps?: CircularProgressRingProps;
      glassRimProps?: GlassRimProps;
      lavaBackgroundProps?: LavaBackgroundProps;
      lavaTone?: LavaTone;
      noticeBoxColors?: NoticeBoxColors;
      noticeBoxProps?: NoticeBoxProps;
      noticeBoxTone?: NoticeBoxTone;
      sectionHeaderProps?: SectionHeaderProps;
      sectionHeaderVariant?: SectionHeaderVariant;
      settingsActionRowProps?: SettingsActionRowProps;
      settingsGearButtonProps?: SettingsGearButtonProps;
      settingsTextRowProps?: SettingsTextRowProps;
      settingsToggleRowProps?: SettingsToggleRowProps;
      surfaceCardProps?: SurfaceCardProps;
      bottomDockProps?: BottomDockProps;
      glossaryWordDetailProps?: GlossaryWordDetailProps;
      navRowCardAccent?: NavRowCardAccent;
      navRowCardProps?: NavRowCardProps;
      tabScreenHeaderProps?: TabScreenHeaderProps;
    } = {};

    expect(typeSurface).toEqual({});
  });
});
