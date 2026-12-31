import { isSameSentenceMeaning, isSameWordMeaning } from "../../../src/engine/dutchMeaningModel";

describe("isSameWordMeaning", () => {
  it.each([
    ["alstublieft", "alstublieft!"],
    ["Alstublieft", "alstublieft"],
    ["hagel", "hagel (neerslag)"],
    ["(het) huis", "huis"],
    ["tas, zak", "zak, tas"],
    ["gehuwd", "gehuwd, getrouwd"],
    ["alstublieft (verzoek)", "alstublieft (aanreiken, ev.)"],
    ["oom (vaderskant)", "oom (broer van moeder)"],
  ])("treats %j and %j as the same answer", (a, b) => {
    expect(isSameWordMeaning(a, b)).toBe(true);
    expect(isSameWordMeaning(b, a)).toBe(true);
  });

  it.each([
    ["man", "kan"],
    ["alstubleft", "alstublieft!"],
    ["jullie maken, doen", "zij maken, doen"],
    ["zak", "zakdoek"],
    ["tot ziens", "ziens"],
    ["", ""],
    ["(dat)", "(dat)"],
    ["!", "?"],
  ])("keeps %j and %j apart", (a, b) => {
    expect(isSameWordMeaning(a, b)).toBe(false);
    expect(isSameWordMeaning(b, a)).toBe(false);
  });
});

describe("isSameSentenceMeaning", () => {
  it.each([
    ["Alstublieft. Nog iets anders?", "Alstublieft, nog iets?"],
    ["Dank u en een prettige dag verder!", "Dank u, prettige dag!"],
    ["Goed, tot vanavond.", "Tot vanavond."],
    ["Zeer goed.", "Zeer goed!"],
    ["Het is een Aramese/Assyrische familie.", "Het is een Aramese/ Assyrische familie."],
    ["Kom de foto's bekijken.", "Kom de foto’s bekijken."],
  ])("treats %j and %j as the same answer", (a, b) => {
    expect(isSameSentenceMeaning(a, b)).toBe(true);
    expect(isSameSentenceMeaning(b, a)).toBe(true);
  });

  it.each([
    ["Hij slaapt.", "Slaapt hij?"],
    ["Ik ga.", "Ik ga niet."],
    ["Ik ga weg.", "Ik ga niet weg."],
    ["Ik eet.", "Ik eet brood."],
    ["Ik ga naar school.", "Ik ga morgen naar school."],
    ["Ik kom.", "Ik kom ook."],
    ["Hij is er.", "Hij is er nog."],
    ["Ik kom.", "Ik kom wel."],
    ["Kom je?", "Kom je toch?"],
    ["Hoe heet jouw vader?", "Hoe heet jouw moeder?"],
    ["Hier slaapt hij.", "Hij slaapt hier."],
    ["Hij ziet de man.", "De man ziet hij nu."],
    ["Goed.", "Heel goed."],
    ["", ""],
  ])("keeps %j and %j apart", (a, b) => {
    expect(isSameSentenceMeaning(a, b)).toBe(false);
    expect(isSameSentenceMeaning(b, a)).toBe(false);
  });
});
