import {
  extractAudioFilename,
  resolveBundledAudioUri,
  BundledAudioManifest,
} from "../../../src/engine/offlineAudioResolver";

describe("offlineAudioResolver", () => {
  const populatedManifest: BundledAudioManifest = {
    bundled: true,
    files: ["14219.mp3", "14229.mp3"],
  };

  const emptyManifest: BundledAudioManifest = {
    bundled: false,
    files: [],
  };

  it("extracts the canonical .mp3 basename from Surayt URLs", () => {
    expect(extractAudioFilename("https://textbook.surayt.com/files/14219.mp3")).toBe("14219.mp3");
    expect(extractAudioFilename("https://textbook.surayt.com/files/14229.mp3?v=2")).toBe(
      "14229.mp3"
    );
    expect(extractAudioFilename("")).toBeNull();
    expect(extractAudioFilename(null)).toBeNull();
    expect(extractAudioFilename("https://textbook.surayt.com/files/readme.txt")).toBeNull();
  });

  it("resolves asset:///audio/<file> on Android when present in the bundled manifest", () => {
    expect(
      resolveBundledAudioUri(
        "https://textbook.surayt.com/files/14219.mp3",
        "android",
        populatedManifest
      )
    ).toBe("asset:///audio/14219.mp3");
  });

  it("returns null on Android when file is not in manifest or manifest is disabled (Expo Go)", () => {
    expect(
      resolveBundledAudioUri(
        "https://textbook.surayt.com/files/99999.mp3",
        "android",
        populatedManifest
      )
    ).toBeNull();

    expect(
      resolveBundledAudioUri(
        "https://textbook.surayt.com/files/14219.mp3",
        "android",
        emptyManifest
      )
    ).toBeNull();
  });

  it("resolves <bundle>/audio/<file> on iOS when present in manifest and bundle URI is given", () => {
    expect(
      resolveBundledAudioUri(
        "https://textbook.surayt.com/files/14219.mp3",
        "ios",
        populatedManifest,
        "file:///var/containers/Bundle/Application/UUID/Zayto.app/"
      )
    ).toBe("file:///var/containers/Bundle/Application/UUID/Zayto.app/audio/14219.mp3");
  });

  it("returns null on iOS when bundle URI is missing or file is not in manifest", () => {
    expect(
      resolveBundledAudioUri(
        "https://textbook.surayt.com/files/14219.mp3",
        "ios",
        populatedManifest
      )
    ).toBeNull();

    expect(
      resolveBundledAudioUri(
        "https://textbook.surayt.com/files/99999.mp3",
        "ios",
        populatedManifest,
        "file:///var/containers/Bundle/Application/UUID/Zayto.app"
      )
    ).toBeNull();
  });

  it("returns null on web even when manifest is populated", () => {
    expect(
      resolveBundledAudioUri(
        "https://textbook.surayt.com/files/14219.mp3",
        "web",
        populatedManifest
      )
    ).toBeNull();
  });
});
