import { LineCounter, parseAllDocuments, visit } from "yaml";

export function parseYaml(source) {
  const lineCounter = new LineCounter();
  const documents = parseAllDocuments(source, { lineCounter, strict: true, uniqueKeys: true });
  for (const document of documents) {
    if (document.errors.length) throw document.errors[0];

    // Validate aliases in source order without resolving or expanding them.
    const defined = new Set();
    visit(document, {
      Node(_key, node) {
        if (node.anchor) defined.add(node.anchor);
      },
      Alias(_key, alias) {
        if (defined.has(alias.source)) return;
        const { line, col } = lineCounter.linePos(alias.range[0]);
        throw new SyntaxError(line + ":" + col + " · Undefined YAML alias *" + alias.source);
      }
    });
  }
  return documents;
}
