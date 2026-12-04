const youtubeVideoIdPattern = /^[A-Za-z0-9_-]{11}$/;

export function extractYouTubeVideoId(input: string): string {
  const value = input.trim();
  const iframeSource = value.match(/<iframe\b[^>]*\bsrc\s*=\s*["']([^"']+)["'][^>]*>/i)?.[1];
  const candidate = (iframeSource ?? value).replaceAll("&amp;", "&");
  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    throw new Error("Enter a valid YouTube video URL or an iframe embed code.");
  }

  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  if (!(["youtube.com", "youtube-nocookie.com", "m.youtube.com", "youtu.be"].includes(host))) {
    throw new Error("Only YouTube video links and YouTube iframe embeds are supported.");
  }

  let videoId = "";
  if (host === "youtu.be") {
    videoId = url.pathname.split("/").filter(Boolean)[0] ?? "";
  } else {
    videoId = url.searchParams.get("v") ?? "";
    if (!videoId) {
      const parts = url.pathname.split("/").filter(Boolean);
      const embedIndex = parts.findIndex((part) => ["embed", "shorts", "live", "v"].includes(part));
      if (embedIndex >= 0) videoId = parts[embedIndex + 1] ?? "";
    }
  }

  if (!youtubeVideoIdPattern.test(videoId)) {
    throw new Error("The YouTube video ID is missing or invalid.");
  }
  return videoId;
}

export function youtubeEmbedUrl(videoId: string): string {
  if (!youtubeVideoIdPattern.test(videoId)) throw new Error("Invalid YouTube video ID.");
  return `https://www.youtube-nocookie.com/embed/${videoId}`;
}

export function youtubeThumbnailUrl(videoId: string): string {
  if (!youtubeVideoIdPattern.test(videoId)) throw new Error("Invalid YouTube video ID.");
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}
