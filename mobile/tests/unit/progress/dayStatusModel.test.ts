import {
  formatActiveTodayNl,
  formatInactiveDayNl,
  formatRestDaysNl,
  formatStartTodayNl,
  formatStreakAccessibilityNl,
} from "../../../src/core/progress/dayStatusModel";

describe("dayStatusModel", () => {
  test("confirms an active day with the streak length and stays silent otherwise", () => {
    expect(formatActiveTodayNl({ practicedToday: true, currentStreak: 5 })).toBe(
      "Vandaag actief, reeks van 5 dagen"
    );
    expect(formatActiveTodayNl({ practicedToday: true, currentStreak: 1 })).toBe(
      "Vandaag actief, reeks van 1 dag"
    );
    expect(formatActiveTodayNl({ practicedToday: false, currentStreak: 5 })).toBeUndefined();
  });

  test("tells screen readers the streak and whether today counts already", () => {
    expect(formatStreakAccessibilityNl({ practicedToday: true, currentStreak: 5 })).toBe(
      "Reeks van 5 dagen, vandaag actief"
    );
    expect(formatStreakAccessibilityNl({ practicedToday: false, currentStreak: 1 })).toBe(
      "Reeks van 1 dag, vandaag nog niet geoefend"
    );
    expect(formatStreakAccessibilityNl({ practicedToday: false, currentStreak: 0 })).toBe(
      "Reeks van 0 dagen, vandaag nog niet geoefend"
    );
  });

  test("invites without pressure before the first answer of the day", () => {
    expect(formatStartTodayNl(0)).toBe("Eén goed antwoord start je reeks");
    expect(formatStartTodayNl(4)).toBe("Eén goed antwoord en je reeks telt door");
  });

  test.each([
    [0, 0, null],
    [0, 1, "Nog 4 oefendagen en je spaart een rustdag"],
    [0, 4, "Nog 1 oefendag en je spaart een rustdag"],
    [0, 5, "Nog 5 oefendagen en je spaart een rustdag"],
    [0, 12, "Nog 3 oefendagen en je spaart een rustdag"],
    [1, 6, "1 rustdag gespaard. Die vangt een gemiste dag vanzelf op."],
    [2, 14, "2 rustdagen gespaard, meer kan niet. Ze vangen gemiste dagen vanzelf op."],
  ])("describes %i saved rest days at a streak of %i", (restDays, currentStreak, expected) => {
    expect(formatRestDaysNl({ restDays, currentStreak })).toBe(expected);
  });

  test("names a day without points, where a covering rest day comes first", () => {
    const day = { isCovered: false, isToday: false, studySeconds: 0 };
    expect(formatInactiveDayNl(day)).toBe("Niet geoefend");
    expect(formatInactiveDayNl({ ...day, isToday: true })).toBe("Nog niet geoefend");
    expect(formatInactiveDayNl({ ...day, studySeconds: 8 })).toBe("Kort geoefend");
    expect(formatInactiveDayNl({ ...day, isCovered: true })).toBe("Rustdag, je reeks loopt door");
    expect(formatInactiveDayNl({ ...day, isCovered: true, studySeconds: 8 })).toBe(
      "Rustdag, je reeks loopt door"
    );
  });
});
