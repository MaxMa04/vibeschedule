import { set } from 'lodash';
import type { PfmFeedPost } from './pfm.client';
import type { PfmPlatform } from './pfm.platforms';

// The numbers a public profile shows, by the label the platform's metric has
// in pfm.platforms.ts. A metric the platform does not list there is dropped
// (TikTok has no "Gespeichert").
export const OFFLINE_METRICS = {
  views: 'Aufrufe',
  likes: 'Likes',
  comments: 'Kommentare',
  shares: 'Geteilt',
  saves: 'Gespeichert',
} as const;

export type OfflineMetrics = Partial<
  Record<keyof typeof OFFLINE_METRICS, number>
>;

export interface OfflineFeedRow {
  platformPostId: string;
  postedAt: Date;
  url: string | null;
  caption: string | null;
  thumbnail: string | null;
  metrics: unknown;
}

// A saved profile post as the PfM feed would report it, so analytics and the
// linking of manual posts read both the same way
export function offlineFeedPost(
  platform: Pick<PfmPlatform, 'metrics'> | undefined,
  row: OfflineFeedRow
): PfmFeedPost {
  const values = (row.metrics || {}) as Record<string, unknown>;
  const metrics: Record<string, unknown> = {};
  for (const [key, label] of Object.entries(OFFLINE_METRICS)) {
    const value = values[key];
    const path = platform?.metrics.find((m) => m.label === label)?.path;
    if (path && typeof value === 'number' && Number.isFinite(value)) {
      set(metrics, path, value);
    }
  }
  return {
    platform_post_id: row.platformPostId,
    posted_at: row.postedAt.toISOString(),
    platform_url: row.url ?? undefined,
    caption: row.caption ?? undefined,
    media: row.thumbnail ? [{ thumbnail_url: row.thumbnail }] : [],
    metrics,
  };
}
