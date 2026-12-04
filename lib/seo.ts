import "server-only";

export function getPublicBaseUrl(): URL {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  try {
    const value = configured || "http://localhost:3000";
    const isLocalhost = /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(value);
    const normalized = /^[a-z][a-z\d+.-]*:\/\//i.test(value)
      ? value
      : `${isLocalhost ? "http" : "https"}://${value}`;
    const url = new URL(normalized);
    if (url.protocol === "http:" || url.protocol === "https:") return url;
  } catch (error) {
    console.error("[seo] NEXT_PUBLIC_APP_URL is invalid", error);
  }
  return new URL("http://localhost:3000");
}

export function serializeJsonLd(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}
