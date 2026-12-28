import {
  PREFERENCE_PAUSED_HINT_NL,
  PREFERENCE_PAUSED_STATUS_NL,
  SCRIPT_LESSON_SETTINGS_TITLE_NL,
  SCRIPT_MODE_SCOPE_HINT_NL,
  SCRIPT_MODE_SCOPE_SUBLABEL_NL,
  SCRIPT_MODE_SETTING_TITLE_NL,
  SILENT_MODE_LABEL_NL,
  SILENT_MODE_SUBLABEL_NL,
  SPEAKING_SETTINGS_TITLE_NL,
} from "../../../src/core/config/learningPreferencesCopy";
import {
  SCRIPT_MODE_SCOPE_HINT_NL as SCRIPT_MODE_SCOPE_HINT_REEXPORT_NL,
  buildScriptDisplayModeOptions,
} from "../../../src/core/config/scriptDisplayModeOptions";

const ALL_COPY = [
  SCRIPT_MODE_SETTING_TITLE_NL,
  SCRIPT_MODE_SCOPE_SUBLABEL_NL,
  SCRIPT_MODE_SCOPE_HINT_NL,
  SILENT_MODE_LABEL_NL,
  SILENT_MODE_SUBLABEL_NL,
  PREFERENCE_PAUSED_STATUS_NL,
  PREFERENCE_PAUSED_HINT_NL,
  SCRIPT_LESSON_SETTINGS_TITLE_NL,
  SPEAKING_SETTINGS_TITLE_NL,
];

function expectDutchSentenceCase(copy: string) {
  expect(copy).not.toMatch(/[\u00b7\u2014]/);
  const sentences = copy.match(/[^.!?]+[.!?]/g) ?? [copy];
  for (const sentence of sentences) {
    const words = sentence.trim().split(/\s+/);
    expect(words[0]).toMatch(/^[A-Z]/);
    for (const word of words.slice(1)) {
      expect(word).not.toMatch(/^[A-ZÀ-ÖØ-Þ]/);
    }
  }
}

describe("learningPreferencesCopy", () => {
  test("keeps paused copy lowercase after the first word", () => {
    expect(PREFERENCE_PAUSED_STATUS_NL).toBe("Gepauzeerd door stil oefenen");
    expect(PREFERENCE_PAUSED_HINT_NL).toBe("Zet eerst stil oefenen uit om dit aan te passen");
    expect(PREFERENCE_PAUSED_STATUS_NL).not.toContain("Stil oefenen");
    expect(PREFERENCE_PAUSED_HINT_NL).not.toContain("Stil oefenen");
  });

  test("scope hint is exactly two sentences and names surfaces with their own display", () => {
    expect(SCRIPT_MODE_SCOPE_HINT_REEXPORT_NL).toBe(SCRIPT_MODE_SCOPE_HINT_NL);
    expect(SCRIPT_MODE_SCOPE_HINT_NL).toBe(
      "Geldt voor uitleg, vertaalvragen, zinsopbouw en gesprekken. " +
        "Lezen, schrijven, schriftlessen, examens en het woordenboek houden hun eigen weergave."
    );
    expect(SCRIPT_MODE_SCOPE_SUBLABEL_NL).toBe(
      "Voor uitleg, vertaalvragen en gesprekken in lessen en herhaling"
    );
    const sentences = (SCRIPT_MODE_SCOPE_HINT_NL.match(/[^.!?]+[.!?]/g) ?? []).map((sentence) =>
      sentence.trim()
    );
    expect(sentences).toHaveLength(2);
    expect(sentences).toEqual([
      "Geldt voor uitleg, vertaalvragen, zinsopbouw en gesprekken.",
      "Lezen, schrijven, schriftlessen, examens en het woordenboek houden hun eigen weergave.",
    ]);
  });

  test("uses Dutch sentence case without middle dots or em dashes across shared copy", () => {
    for (const copy of ALL_COPY) {
      expectDutchSentenceCase(copy);
    }
  });

  test("keeps the Serto-only option subtitle concise", () => {
    const sertoOnly = buildScriptDisplayModeOptions().find(
      (option) => option.mode === "serto_only"
    );
    expect(sertoOnly?.subtitleNl).toBe("Serto zonder Latijnse uitspraak");
  });
});
