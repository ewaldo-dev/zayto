/** Pure readers for the XML of `uiautomator dump`. */

/** Values that contain a double quote are written between single quotes. */
const ATTRIBUTE = / ([\w-]+)=(?:"([^"]*)"|'([^']*)')/g;
const ENTITIES = { "&quot;": '"', "&apos;": "'", "&lt;": "<", "&gt;": ">", "&amp;": "&" };
const unescapeXml = (value) =>
  value.replace(/&(?:quot|apos|lt|gt|amp);/g, (entity) => ENTITIES[entity]);

/** Every element on screen as `{ text, description, id, x, y }`, with its centre in pixels. */
export function parseUiNodes(xml) {
  return (xml.match(/<node (?:"[^"]*"|'[^']*'|[^>"'])*>/g) ?? []).map((node) => {
    const attributes = Object.fromEntries(
      [...node.matchAll(ATTRIBUTE)].map(([, name, double, single]) => [
        name,
        unescapeXml(double ?? single),
      ])
    );
    const [left, top, right, bottom] = (attributes.bounds?.match(/-?\d+/g) ?? []).map(Number);
    return {
      text: attributes.text ?? "",
      description: attributes["content-desc"] ?? "",
      id: attributes["resource-id"] ?? "",
      x: (left + right) / 2,
      y: (top + bottom) / 2,
    };
  });
}

/** First element whose text, description, or id matches one of `patterns`, in that order. */
export function findUiTarget(nodes, patterns) {
  for (const pattern of patterns) {
    const node = nodes.find(({ text, description, id }) =>
      [text, description, id].some((label) => label !== "" && pattern.test(label))
    );
    if (node) return { ...node, pattern };
  }
  return null;
}
