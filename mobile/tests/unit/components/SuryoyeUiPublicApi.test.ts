import * as ui from "@suryoye-ui";
import type {
  AudioIconButtonProps,
  BottomSheetProps,
  PillTone,
  SegmentedControlOption,
  SuryoyeButtonVariant,
} from "@suryoye-ui";

jest.mock("lucide-react-native", () => {
  const icons = new Proxy(
    {},
    {
      get: (_target, prop) => (prop === "__esModule" ? true : () => null),
    }
  );
  return icons;
});

describe("@suryoye-ui public API", () => {
  test("exposes every component from the 22 public UI modules", () => {
    expect(ui.AudioErrorBanner).toBeDefined();
    expect(ui.AudioIconButton).toBeDefined();
    expect(ui.BottomSheet).toBeDefined();
    expect(ui.EmptyStateView).toBeDefined();
    expect(ui.KeyboardScrollSpacer).toBeDefined();
    expect(ui.LevelBadge).toBeDefined();
    expect(ui.LevelUpModal).toBeDefined();
    expect(ui.OpenSettingsButton).toBeDefined();
    expect(ui.OptionSheet).toBeDefined();
    expect(ui.OptionSheetSection).toBeDefined();
    expect(ui.Pill).toBeDefined();
    expect(ui.PressableScale).toBeDefined();
    expect(ui.ResultHero).toBeDefined();
    expect(ui.ScreenTopBar).toBeDefined();
    expect(ui.SearchField).toBeDefined();
    expect(ui.SegmentedControl).toBeDefined();
    expect(ui.SheetActionRow).toBeDefined();
    expect(ui.SheetHeader).toBeDefined();
    expect(ui.SheetOptionRow).toBeDefined();
    expect(ui.SmoothProgressBar).toBeDefined();
    expect(ui.SummaryStatTile).toBeDefined();
    expect(ui.SuryoyeButton).toBeDefined();
    expect(ui.WordListRow).toBeDefined();
    expect(ui.XpGainToast).toBeDefined();
  });

  test("exposes representative helpers and keeps app-shell error UI outside the barrel", () => {
    expect(ui.PILL_ICON_SIZE).toEqual({ xs: 11, sm: 13, md: 15 });
    expect(ui.resolvePillColors).toBeDefined();
    expect(ui.clampProgressPct).toBeDefined();
    expect(ui.computeKeyboardSpacerHeight).toBeDefined();
    expect(ui.resolveXpToastTier).toBeDefined();
    expect("AppErrorView" in ui).toBe(false);
    expect("RootErrorBoundary" in ui).toBe(false);
    expect("RootErrorCatcher" in ui).toBe(false);
  });

  test("exposes public prop and variant types", () => {
    const typeSurface: {
      pillTone?: PillTone;
      buttonVariant?: SuryoyeButtonVariant;
      option?: SegmentedControlOption<string>;
      audioProps?: AudioIconButtonProps;
      sheetProps?: BottomSheetProps;
    } = {};

    expect(typeSurface).toEqual({});
  });
});
