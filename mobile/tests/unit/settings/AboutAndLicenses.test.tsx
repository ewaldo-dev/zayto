import * as fs from "fs";
import * as path from "path";
import * as WebBrowser from "expo-web-browser";
import { fireEvent, render } from "@testing-library/react-native";
import { SOURCE_URLS } from "../../../src/core/config/legalUrls";
import AboutScreen from "../../../src/features/settings/AboutScreen";
import LicensesScreen from "../../../src/features/settings/LicensesScreen";
import {
  FONT_LICENSES,
  RUNTIME_LICENSE_GROUPS,
} from "../../../src/features/settings/model/licensesData";
import { useAppStore } from "../../../src/store/useAppStore";

jest.mock("lucide-react-native", () => ({
  ArrowLeft: () => null,
  ChevronDown: () => null,
  ChevronUp: () => null,
  ExternalLink: () => null,
  MessageSquarePlus: () => null,
}));

jest.mock("expo-constants", () => ({
  __esModule: true,
  default: { expoConfig: { version: "1.0.0" } },
}));

jest.mock("expo-router", () => ({
  useRouter: () => ({
    push: jest.fn(),
    back: jest.fn(),
    replace: jest.fn(),
    canGoBack: () => true,
  }),
}));

describe("AboutScreen and LicensesScreen", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useAppStore.setState({ feedbackModalRequestSeq: 0 });
  });

  test("AboutScreen shows brand anchor, language variant note, feedback link, and approved attribution", async () => {
    const { getByRole, getByText, getAllByText, queryByRole, queryByText } = await render(
      <AboutScreen />
    );

    expect(getByText("Zayto")).toBeTruthy();
    expect(getByText("Versie 1.0.0")).toBeTruthy();
    expect(getByText("Over de taalvariant")).toBeTruthy();
    expect(getByText("Bronvermelding")).toBeTruthy();
    expect(queryByText(/Beoordeel Zayto/i)).toBeNull();
    expect(getByText("Aramaic-Online Project (AOP)")).toBeTruthy();
    expect(getByText("Surayt-Aramaic Online Project (SAOP)")).toBeTruthy();
    expect(getAllByText("Prof. Dr. Shabo Talay").length).toBeGreaterThanOrEqual(2);
    expect(getAllByText("Freie Universität Berlin").length).toBeGreaterThanOrEqual(2);
    expect(getByText("Bar Hebraeus Verlag / St. Ephrem Monastery")).toBeTruthy();
    expect(getByText("projectpartners")).toBeTruthy();
    expect(getByText("Erasmus+")).toBeTruthy();

    await fireEvent.press(getByText("Opmerking over een woord of uitspraak? Geef feedback"));
    expect(useAppStore.getState().feedbackModalRequestSeq).toBe(1);

    expect(getByText("textbook.surayt.com")).toBeTruthy();
    expect(getByText("corpus.surayt.com")).toBeTruthy();
    expect(getByText("morephrem.com")).toBeTruthy();
    expect(queryByRole("link", { name: /textbook\.surayt\.com/ })).toBeNull();
    expect(queryByRole("link", { name: /corpus\.surayt\.com/ })).toBeNull();
    expect(queryByRole("link", { name: /morephrem\.com/ })).toBeNull();

    for (const name of [/^Aramaic-Online Project\./, /^CC BY 4\.0 licentie/, /^github\.com/]) {
      expect(getByRole("link", { name })).toBeTruthy();
    }

    await fireEvent.press(getByText("Aramaic-Online Project"));
    await fireEvent.press(getByText("CC BY 4.0 licentie"));

    expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith(
      SOURCE_URLS.aramaicOnlineProject,
      expect.any(Object)
    );
    expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith(
      SOURCE_URLS.ccBy40Nl,
      expect.any(Object)
    );
    expect(WebBrowser.openBrowserAsync).not.toHaveBeenCalledWith(
      "https://textbook.surayt.com",
      expect.any(Object)
    );
    expect(WebBrowser.openBrowserAsync).not.toHaveBeenCalledWith(
      "https://corpus.surayt.com",
      expect.any(Object)
    );
    expect(WebBrowser.openBrowserAsync).not.toHaveBeenCalledWith(
      "https://morephrem.com",
      expect.any(Object)
    );

    const openSourceTitle = "Open source";
    const openSourceBody =
      "De broncode van de Zayto-app is open source (GPL-3.0 met App Store- en Google Play-uitzondering) en openbaar in te zien op GitHub. Dit geldt alleen voor de app-software; de naam en het logo van Zayto, het Šlomo Surayt-lesmateriaal en de audio-opnames vallen buiten de open-source code-licentie.";
    const githubRowLabel = "github.com/ewaldo-dev/zayto";
    const githubRowSub = "Broncode van Zayto op GitHub";

    expect(getByText(openSourceTitle)).toBeTruthy();
    expect(getByText(openSourceBody)).toBeTruthy();
    expect(getByText(githubRowSub)).toBeTruthy();
    expect(openSourceTitle + openSourceBody + githubRowLabel + githubRowSub).not.toMatch(
      /[\u00b7\u2014]/
    );

    await fireEvent.press(getByText(githubRowLabel));
    expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith(
      SOURCE_URLS.githubRepo,
      expect.any(Object)
    );
  });

  test("LicensesScreen renders Noto copyrights and mounts full license text only when expanded", async () => {
    const { getByText, getByLabelText, queryByText } = await render(<LicensesScreen />);

    expect(getByText("Google Noto Fonts")).toBeTruthy();
    expect(getByText(/Copyright 2015-2021 Google LLC/)).toBeTruthy();
    expect(getByText(/Copyright 2022 The Noto Project Authors/)).toBeTruthy();
    expect(getByText("drizzle-orm")).toBeTruthy();
    expect(getByText("lucide-react-native")).toBeTruthy();

    // Collapsed by default: full SIL OFL text must not be mounted
    expect(queryByText(/SIL OPEN FONT LICENSE Version 1\.1/)).toBeNull();

    await fireEvent.press(getByLabelText("Volledige licentietekst voor Google Noto Fonts"));
    expect(getByText(/SIL OPEN FONT LICENSE Version 1\.1/)).toBeTruthy();

    await fireEvent.press(getByLabelText("Volledige licentietekst voor Google Noto Fonts"));
    expect(queryByText(/SIL OPEN FONT LICENSE Version 1\.1/)).toBeNull();
  });

  test("licensesData covers every runtime dependency in mobile/package.json exactly once", () => {
    const pkgPath = path.resolve(__dirname, "../../../package.json");
    const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8")) as {
      dependencies: Record<string, string>;
    };
    const expectedDeps = Object.keys(pkg.dependencies).sort();
    const listedDeps = RUNTIME_LICENSE_GROUPS.flatMap((g) => g.packages.map((p) => p.name));

    expect(new Set(listedDeps).size).toBe(listedDeps.length);
    expect([...listedDeps].sort()).toEqual(expectedDeps);
  });

  test("licensesData covers every .ttf font file in mobile/assets/fonts exactly once", () => {
    const fontsDir = path.resolve(__dirname, "../../../assets/fonts");
    const expectedFonts = fs
      .readdirSync(fontsDir)
      .filter((file) => file.toLowerCase().endsWith(".ttf"))
      .sort();
    const listedFonts = FONT_LICENSES.flatMap((font) => font.sourceFiles);

    expect(new Set(listedFonts).size).toBe(listedFonts.length);
    expect([...listedFonts].sort()).toEqual(expectedFonts);
  });

  test("licensesData omits forbidden punctuation and uses flowing paragraphs", () => {
    const allTexts = [
      ...FONT_LICENSES.flatMap((f) => [f.title, ...f.copyrightLines, ...f.licenseParagraphs]),
      ...RUNTIME_LICENSE_GROUPS.flatMap((g) => [
        g.title,
        g.summary,
        ...g.packages.map((p) => `${p.name} ${p.copyright}`),
        ...g.licenseParagraphs,
      ]),
    ];

    for (const text of allTexts) {
      expect(text).not.toContain("\u2014");
      expect(text).not.toContain("\u00b7");
      expect(text).not.toContain("\n");
    }
  });
});
