const voidTags = new Set(["br", "img"]);
const blockTags = new Set([
  "p",
  "h2",
  "h3",
  "h4",
  "blockquote",
  "pre",
  "ul",
  "ol",
  "figure",
  "table",
]);
const tagPattern = /<\/?([a-z][a-z0-9-]*)\b[^>]*>/gi;

export function splitArticleHtmlAtMiddle(
  html: string,
): { before: string; after: string } | null {
  const stack: string[] = [];
  const topLevelBlockEnds: number[] = [];
  for (const match of html.matchAll(tagPattern)) {
    const tag = match[1].toLowerCase();
    const token = match[0];
    if (token.startsWith("</")) {
      const openIndex = stack.lastIndexOf(tag);
      if (openIndex === -1) continue;
      stack.length = openIndex;
      if (stack.length === 0 && blockTags.has(tag)) {
        topLevelBlockEnds.push(match.index + token.length);
      }
    } else if (
      !voidTags.has(tag) &&
      !token.endsWith("/>")
    ) {
      stack.push(tag);
    }
  }
  if (topLevelBlockEnds.length < 2) return null;

  const splitAt = topLevelBlockEnds[Math.floor(topLevelBlockEnds.length / 2)];
  const before = html.slice(0, splitAt).trim();
  const after = html.slice(splitAt).trim();
  return before && after ? { before, after } : null;
}
