import { loadDeviceScript } from "../../helpers/loadDeviceScript";

interface UiNode {
  text: string;
  description: string;
  id: string;
  x: number;
  y: number;
}
const ui = loadDeviceScript<{
  parseUiNodes: (xml: string) => UiNode[];
  findUiTarget: (nodes: UiNode[], patterns: RegExp[]) => (UiNode & { pattern: RegExp }) | null;
}>("uiDump.mjs");
const answers = loadDeviceScript<{
  learnFromIntro: (nodes: UiNode[], learned: Map<string, string>) => void;
  pickLearnedOption: (nodes: UiNode[], learned: Map<string, string>) => UiNode | null;
}>("scriptLessonAnswers.mjs");

const node = (attributes: string, bounds = "[0,100][200,300]") =>
  `<node index="0" ${attributes} bounds="${bounds}" />`;
const option = (index: number, label: string) =>
  node(`text="" resource-id="script-option-${index}" content-desc="${label}"`);

describe("reading the screen of the emulator", () => {
  test("reads quoted titles, entities, and the centre", () => {
    const [title, button] = ui.parseUiNodes(
      node(`text='Welke letter is "Gomal" (g)?' resource-id="" content-desc=""`) +
        node('text="A &amp; B" resource-id="go" content-desc="Verder"', "[10,20][30,60]")
    );
    expect(title.text).toBe('Welke letter is "Gomal" (g)?');
    expect({ ...button }).toEqual({
      text: "A & B",
      description: "Verder",
      id: "go",
      x: 20,
      y: 40,
    });
    expect([...ui.parseUiNodes("")]).toEqual([]);
  });

  test("finds by the order of the patterns, not of the screen", () => {
    const nodes = ui.parseUiNodes(node('text="Later"') + node('text="Doorgaan"'));
    expect(ui.findUiTarget(nodes, [/^Doorgaan$/, /^Later$/])?.text).toBe("Doorgaan");
    expect(ui.findUiTarget(nodes, [/^Klaar$/])).toBeNull();
  });
});

describe("answering with what the lesson taught", () => {
  const learned = new Map<string, string>();
  const read = (xml: string) => ui.parseUiNodes(xml);
  const intro = (glyph: string, name: string) =>
    node(`text="\u2009${glyph}\u2009"`) + node(`text="Naam: ${name}"`);

  beforeAll(() => {
    answers.learnFromIntro(read(intro("ܒ", "Bet")), learned);
    answers.learnFromIntro(read(intro("ܓ", "Gomal")), learned);
  });

  test("from letter to sound and back", () => {
    const toSound = node('text="\u2009ܓ\u2009"') + option(0, "b, Bet") + option(1, "g, Gomal");
    expect(answers.pickLearnedOption(read(toSound), learned)?.id).toBe("script-option-1");
    const toLetter =
      node(`text='Welke Serto-letter is "Bet" (b)?'`) +
      option(0, "\u2009ܒ\u2009") +
      option(1, "\u2009ܓ\u2009");
    expect(answers.pickLearnedOption(read(toLetter), learned)?.id).toBe("script-option-0");
  });

  test("never guesses a letter it did not see", () => {
    const unknown = node('text="\u2009ܢ\u2009"') + option(0, "n, Nun") + option(1, "b, Bet");
    expect(answers.pickLearnedOption(read(unknown), learned)).toBeNull();
    expect(answers.pickLearnedOption(read(node('text="Bet"')), learned)).toBeNull();
  });
});
