export interface YouTubeRssVideo {
  youtubeVideoId: string;
  youtubeChannelId: string;
  title: string;
  description?: string;
  thumbnailUrl?: string;
  publishedAt?: Date;
  watchUrl: string;
}

export interface YouTubeVideoDetails extends YouTubeRssVideo {
  durationSeconds?: number;
  viewCount: number;
  isAvailable: boolean;
}

export interface YouTubeChannelFeed {
  channelId: string;
  channelTitle?: string;
  videos: YouTubeRssVideo[];
}
