import DOMPurify from "isomorphic-dompurify";

const allowedTags = [
  "p", "br", "strong", "b", "em", "i", "u", "s",
  "h2", "h3", "h4", "blockquote", "pre", "code",
  "ul", "ol", "li", "a", "img", "figure", "figcaption",
  "table", "thead", "tbody", "tr", "th", "td",
];

export function sanitizeArticleHtml(html: string): string {
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: allowedTags,
    ALLOWED_ATTR: [
      "href", "src", "alt", "title", "target", "rel",
      "colspan", "rowspan", "width", "height",
    ],
  });
}

export function sanitizeUserSubmittedHtml(html: string): string {
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: [
      "p", "br", "strong", "b", "em", "i", "u", "s",
      "h2", "h3", "h4", "blockquote", "pre", "code",
      "ul", "ol", "li", "a", "figure", "figcaption",
      "table", "thead", "tbody", "tr", "th", "td",
    ],
    ALLOWED_ATTR: ["href", "title", "target", "rel", "colspan", "rowspan"],
  });
}
