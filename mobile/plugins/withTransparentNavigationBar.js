const { AndroidConfig, withAndroidStyles } = require("expo/config-plugins");

const TOOLS_NAMESPACE = "http://schemas.android.com/tools";

/**
 * With button navigation, Android draws a gray contrast scrim over the transparent navigation bar.
 * Turning it off lets the tab bar color show through behind the system buttons.
 *
 * `windowLightNavigationBar` (dark buttons) assumes the current light-only app theme. Replace it
 * with a runtime button style as soon as a dark mode toggle is introduced. `LevelUpModal` is the one
 * dark screen and draws a light strip behind the buttons.
 *
 * Changes here need `npx expo prebuild --platform android` and a new APK.
 */
const NAVIGATION_BAR_ITEMS = [
  { name: "android:enforceNavigationBarContrast", value: "false", targetApi: "29" },
  { name: "android:windowLightNavigationBar", value: "true", targetApi: "27" },
];

function setNavigationBarStyles(styles) {
  styles.resources.$ = { ...styles.resources.$, "xmlns:tools": TOOLS_NAMESPACE };
  return NAVIGATION_BAR_ITEMS.reduce(
    (current, item) =>
      AndroidConfig.Styles.assignStylesValue(current, {
        add: true,
        parent: AndroidConfig.Styles.getAppThemeGroup(),
        ...item,
      }),
    styles
  );
}

function withTransparentNavigationBar(config) {
  return withAndroidStyles(config, (modConfig) => {
    modConfig.modResults = setNavigationBarStyles(modConfig.modResults);
    return modConfig;
  });
}

withTransparentNavigationBar.setNavigationBarStyles = setNavigationBarStyles;

module.exports = withTransparentNavigationBar;
