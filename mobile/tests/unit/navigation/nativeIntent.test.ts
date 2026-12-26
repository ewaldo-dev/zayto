import { redirectSystemPath } from "../../../src/app/+native-intent";

describe("redirectSystemPath (+native-intent) reading and scheme handling", () => {
  it("redirects /reading variants and custom schemes to readings section", () => {
    expect(redirectSystemPath({ path: "/reading", initial: true })).toBe(
      "/(tabs)/dictionary?section=readings"
    );
    expect(redirectSystemPath({ path: "/reading/", initial: false })).toBe(
      "/(tabs)/dictionary?section=readings"
    );
    expect(redirectSystemPath({ path: "zayto://reading", initial: true })).toBe(
      "/(tabs)/dictionary?section=readings"
    );
    expect(redirectSystemPath({ path: "zayto:///reading/", initial: false })).toBe(
      "/(tabs)/dictionary?section=readings"
    );
  });

  it("redirects ?tab=surcofo variants (case-insensitive, stripping #fragments)", () => {
    expect(redirectSystemPath({ path: "/reading?tab=surcofo", initial: true })).toBe(
      "/(tabs)/dictionary?section=surcofo"
    );
    expect(redirectSystemPath({ path: "zayto://reading?tab=surcofo", initial: true })).toBe(
      "/(tabs)/dictionary?section=surcofo"
    );
    expect(redirectSystemPath({ path: "zayto://reading?tab=SURCOFO#top", initial: false })).toBe(
      "/(tabs)/dictionary?section=surcofo"
    );
    expect(redirectSystemPath({ path: "/reading?tab=unknown#frag", initial: false })).toBe(
      "/(tabs)/dictionary?section=readings"
    );
  });

  it("leaves /reading/[id] and /reading/exercises/[id] untouched", () => {
    expect(redirectSystemPath({ path: "/reading/reading_1", initial: false })).toBe(
      "/reading/reading_1"
    );
    expect(redirectSystemPath({ path: "zayto://reading/reading_1", initial: true })).toBe(
      "zayto://reading/reading_1"
    );
    expect(redirectSystemPath({ path: "/reading/exercises/reading_1", initial: false })).toBe(
      "/reading/exercises/reading_1"
    );
  });

  it("still blocks /exam and /alphabet/exam routes across relative and custom-scheme URLs", () => {
    expect(redirectSystemPath({ path: "/exam/phase_1", initial: true })).toBe("/(tabs)/learn");
    expect(redirectSystemPath({ path: "zayto://exam/phase_1", initial: true })).toBe(
      "/(tabs)/learn"
    );
    expect(redirectSystemPath({ path: "zayto://alphabet/exam?mode=phase", initial: true })).toBe(
      "/(tabs)/learn"
    );
    expect(
      redirectSystemPath({
        path: "zayto://alphabet/lesson/script_01_letters_a?mode=remediation&examKey=phase_script",
        initial: true,
      })
    ).toBe("/(tabs)/learn");
  });

  it("blocks uppercase, doubly encoded, percent-encoded query params, and universal https exam links", () => {
    expect(redirectSystemPath({ path: "/Exam/phase_1", initial: true })).toBe("/(tabs)/learn");
    expect(redirectSystemPath({ path: "zayto://%2565xam/phase_1", initial: true })).toBe(
      "/(tabs)/learn"
    );
    expect(redirectSystemPath({ path: "https://zayto.app/exam/phase_1", initial: true })).toBe(
      "/(tabs)/learn"
    );
    expect(
      redirectSystemPath({
        path: "https://zayto.app/alphabet/exam?mode=phase",
        initial: true,
      })
    ).toBe("/(tabs)/learn");
    expect(
      redirectSystemPath({
        path: "zayto://lesson/lesson_1?%6d%6f%64%65=REMEDIATION",
        initial: true,
      })
    ).toBe("/(tabs)/learn");
    expect(
      redirectSystemPath({
        path: "zayto://lesson/lesson_1?%65xam%4bey=phase_1",
        initial: true,
      })
    ).toBe("/(tabs)/learn");
  });
});
