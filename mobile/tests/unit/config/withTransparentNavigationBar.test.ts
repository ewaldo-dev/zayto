import fs from "fs";
import path from "path";

type StyleItem = { $: Record<string, string>; _: string };
type StylesXml = {
  resources: {
    $?: Record<string, string>;
    style: { $: { name: string; parent: string }; item: StyleItem[] }[];
  };
};

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { setNavigationBarStyles } = require("../../../plugins/withTransparentNavigationBar") as {
  setNavigationBarStyles: (styles: StylesXml) => StylesXml;
};

function createStyles(): StylesXml {
  return {
    resources: {
      style: [
        {
          $: { name: "AppTheme", parent: "Theme.AppCompat.DayNight.NoActionBar" },
          item: [{ $: { name: "android:navigationBarColor" }, _: "@android:color/transparent" }],
        },
        { $: { name: "Theme.App.SplashScreen", parent: "AppTheme" }, item: [] },
      ],
    },
  };
}

describe("withTransparentNavigationBar", () => {
  it("disables the contrast scrim and keeps the system buttons dark", () => {
    const { resources } = setNavigationBarStyles(createStyles());
    const appTheme = resources.style.find((style) => style.$.name === "AppTheme");

    expect(appTheme?.item).toEqual([
      { $: { name: "android:navigationBarColor" }, _: "@android:color/transparent" },
      {
        $: { name: "android:enforceNavigationBarContrast", "tools:targetApi": "29" },
        _: "false",
      },
      { $: { name: "android:windowLightNavigationBar", "tools:targetApi": "27" }, _: "true" },
    ]);
    expect(resources.style[1].item).toEqual([]);
  });

  it("declares the tools namespace that tools:targetApi needs", () => {
    const { resources } = setNavigationBarStyles(createStyles());
    expect(resources.$?.["xmlns:tools"]).toBe("http://schemas.android.com/tools");
  });

  it("adds no duplicate items when prebuild runs again", () => {
    const once = setNavigationBarStyles(createStyles());
    const snapshot = JSON.parse(JSON.stringify(once));
    expect(setNavigationBarStyles(once)).toEqual(snapshot);
  });

  it("is registered in app.json", () => {
    const appJson = JSON.parse(
      fs.readFileSync(path.join(__dirname, "../../../app.json"), "utf8")
    ) as { expo: { plugins: unknown[] } };
    expect(appJson.expo.plugins).toContain("./plugins/withTransparentNavigationBar.js");
  });
});
