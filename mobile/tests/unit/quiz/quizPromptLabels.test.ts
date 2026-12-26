import {
  getWordQuizPromptLabel,
  type WordQuizStepType,
} from "../../../src/features/quiz/model/quizPromptLabels";

describe("getWordQuizPromptLabel", () => {
  const cases: [WordQuizStepType, string][] = [
    ["intro", "Nieuw woord: luister eerst"],
    ["speak_shadow", "Spreek na & vergelijk"],
    ["surayt_to_nl", "Kies de juiste vertaling"],
    ["serto_only_to_nl", "Lees het Serto en kies de vertaling"],
    ["nl_to_surayt", "Welk Surayt-woord is dit?"],
    ["nl_to_surayt_type", "Typ het Surayt-woord (fonetisch)"],
    ["serto_tile_build", "Bouw het woord in Serto"],
    ["word_write", "Schrijf het woord in Serto"],
    ["audio_only", "Luister goed en kies de vertaling"],
    ["dialogue_listen", "Dialoog: wat hoor je?"],
    ["sentence_build", "Bouw de Surayt-zin"],
  ];

  test.each(cases)("returns exact Dutch sentence-case label for %s", (type, expected) => {
    expect(getWordQuizPromptLabel({ type })).toBe(expected);
  });

  test("returns retry override only when enabled outside exam mode", () => {
    expect(
      getWordQuizPromptLabel({
        type: "serto_only_to_nl",
        overrideWithRetryLabel: true,
        isRefresher: true,
      })
    ).toBe("Nog een keer proberen");

    expect(
      getWordQuizPromptLabel({
        type: "serto_only_to_nl",
        overrideWithRetryLabel: true,
        examMode: true,
      })
    ).toBe("Lees het Serto en kies de vertaling");
  });

  test("supports unvocalized Serto label for serto_only_to_nl", () => {
    expect(
      getWordQuizPromptLabel({
        type: "serto_only_to_nl",
        useUnvocalizedSerto: true,
      })
    ).toBe("Lees ongevocaliseerd Serto (gevorderd)");
  });

  test("uses shorter typing label in exam mode", () => {
    expect(
      getWordQuizPromptLabel({
        type: "nl_to_surayt_type",
        examMode: true,
      })
    ).toBe("Typ het Surayt-woord");
  });

  test("prefixes refresher rounds with lowercased first character", () => {
    expect(
      getWordQuizPromptLabel({
        type: "surayt_to_nl",
        isRefresher: true,
      })
    ).toBe("Opfrisser: kies de juiste vertaling");

    expect(
      getWordQuizPromptLabel({
        type: "serto_only_to_nl",
        useUnvocalizedSerto: true,
        isRefresher: true,
      })
    ).toBe("Opfrisser: lees ongevocaliseerd Serto (gevorderd)");

    expect(
      getWordQuizPromptLabel({
        type: "surayt_to_nl",
        isRefresher: true,
        examMode: true,
      })
    ).toBe("Kies de juiste vertaling");
  });
});
