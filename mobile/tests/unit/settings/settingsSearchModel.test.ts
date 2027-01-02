import {
  getAvailableSettingsRows,
  SETTINGS_SEARCH_INDEX,
  SettingsRowId,
} from "../../../src/features/settings/model/settingsSearchIndex";
import {
  matchSettingsRows,
  normalizeSearchText,
} from "../../../src/features/settings/model/settingsSearchModel";

import { useRenewedPath } from "../../helpers/renewedPath";

const everyRow = getAvailableSettingsRows({
  isWeb: false,
  hasSkippedChapters: true,
  canReviewInStore: true,
});

const find = (query: string, ids: readonly SettingsRowId[] = everyRow) => {
  const matches = matchSettingsRows(query, ids, SETTINGS_SEARCH_INDEX);
  return matches && [...matches];
};

const SOUND_CARD = ["silentMode", "speakingMode", "autoPlayAudio", "soundEffects", "vibration"];

describe("the start point", () => {
  afterEach(() => jest.restoreAllMocks());

  test("is a setting only on a path that follows on an older one", () => {
    expect(everyRow).not.toContain("startPoint");
    useRenewedPath();
    const rows = getAvailableSettingsRows({
      isWeb: false,
      hasSkippedChapters: false,
      canReviewInStore: false,
    });
    expect(find("niveau", rows)).toContain("startPoint");
    expect(find("beginnen", rows)).toEqual(["startPoint"]);
  });
});

describe("settings search", () => {
  test.each([
    ["latijn", ["scriptMode"]],
    ["serto", ["scriptMode"]],
    ["letters", ["scriptMode"]],
    ["mute", ["silentMode"]],
    ["dempen", ["silentMode"]],
    ["trein", ["silentMode"]],
    ["trillen", ["vibration"]],
    ["vibratie", ["vibration"]],
    ["melding", ["reminders"]],
    ["notificatie", ["reminders"]],
    ["backup", ["backup"]],
    ["back-up", ["backup"]],
    ["export", ["backup"]],
    ["nieuwe telefoon", ["backup"]],
    ["examen", ["examLevel"]],
    // "overgeslagen" holds "slagen" as part of the word.
    ["slagen", ["examLevel", "skippedCheck"]],
    ["toetsnrom", ["examLevel"]],
    ["geulid", SOUND_CARD],
    ["gelduid", SOUND_CARD],
  ])("finds the rows for %s", (query, expected) => {
    expect(find(query)).toEqual(expected);
  });

  test("matches part of a compound word from three letters on", () => {
    expect(find("norm")).toContain("examLevel");
    expect(find("effecten")).toEqual(["soundEffects"]);
  });

  test("needs every word, in any order", () => {
    expect(find("effecten geluid")).toEqual(["soundEffects"]);
    expect(find("effecten schrift")).toEqual([]);
  });

  // Neither word stands on its own in a card title, so only a prefix of the long word can match.
  test.each([
    ["herinering", "one letter short"],
    ["herinnnering", "one letter too many"],
    ["herinnreing", "two letters swapped"],
  ])("forgives a typo at the start of a long word: %s (%s)", (query) => {
    expect(find(query)).toEqual(["reminders"]);
  });

  test("uses typos only when nothing matches as typed", () => {
    expect(find("stil")).toEqual(["silentMode"]);
  });

  test("ignores filler words, but searches them when there is nothing else", () => {
    expect(find("zet de trillingen")).toEqual(["vibration"]);
    expect(find("de")).not.toBeNull();
    expect(find("zet")).not.toBeNull();
  });

  test("does not search without a letter or digit", () => {
    expect(find("")).toBeNull();
    expect(find("  - ! ")).toBeNull();
    expect(normalizeSearchText("  Back-up: één! ")).toBe("backup een");
  });

  test("finds nothing for nonsense and never a row that is not there", () => {
    expect(find("xqzvk")).toEqual([]);
    const web = getAvailableSettingsRows({
      isWeb: true,
      hasSkippedChapters: false,
      canReviewInStore: false,
    });
    for (const query of ["trillen", "melding", "backup", "schud", "beoordeel", "overgeslagen"]) {
      expect(find(query, web)).toEqual([]);
    }
  });

  test("keeps the suggestions of the empty state working on every platform", () => {
    for (const isWeb of [false, true]) {
      const rows = getAvailableSettingsRows({
        isWeb,
        hasSkippedChapters: false,
        canReviewInStore: false,
      });
      for (const query of ["geluid", "schrift", "privacy"]) {
        expect(find(query, rows)?.length).toBeGreaterThan(0);
      }
    }
  });
});
