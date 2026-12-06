import {
  cleanSurcofoHeading,
  getSurcofoQuickSummary,
} from "../../../src/features/reading/model/surcofoDisplayModel";

describe("surcofoDisplayModel", () => {
  it("strips textbook numbering prefixes and inline grammar codes", () => {
    expect(cleanSurcofoHeading("A: Het bepaald lidwoord")).toBe("Het bepaald lidwoord");
    expect(cleanSurcofoHeading("J: Tijden")).toBe("Tijden");
    expect(
      cleanSurcofoHeading("3) Bezittelijk voornaamwoord met achtervoegsel (G.5a): algemene reeks")
    ).toBe("Bezittelijk voornaamwoord met achtervoegsel: algemene reeks");
  });

  it("provides a worked-example summary for all 12 Surcofo sections (4.1 to 4.12)", () => {
    for (let i = 1; i <= 12; i += 1) {
      const summary = getSurcofoQuickSummary(`4.${i}`);
      expect(summary).not.toBeNull();
      expect(summary?.summaryNl.length).toBeGreaterThan(20);
      expect(summary?.exampleSerto.length).toBeGreaterThan(2);
      expect(summary?.exampleLat.length).toBeGreaterThan(2);
      expect(summary?.exampleNl.length).toBeGreaterThan(2);
    }
  });
});
