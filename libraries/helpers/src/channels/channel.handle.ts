// The @ of a channel on its platform. Post for Me reports only the display
// name of a TikTok account (`username` "jonas" for @sjonss), so the handle
// comes from the links of the channel's posts (`platform_url`) or is entered
// by hand. Stored without the @ on Integration.handle.

const HANDLE = /^[a-z0-9._]{2,30}$/;

// tiktok.com/@name/…, youtube.com/@name, instagram.com/name/
const PROFILE_URL =
  /^(?:https?:\/\/)?(?:[a-z]+\.)?(?:tiktok\.com\/@|youtube\.com\/@|instagram\.com\/)([^/?#]+)/i;

/** "@Name", "name" or a profile/post link to "name"; null if it is no handle */
export const normalizeHandle = (value?: string | null) => {
  const input = (value || '').trim();
  const raw = PROFILE_URL.exec(input)?.[1] ?? input.replace(/^@+/, '');
  const handle = raw.toLowerCase();
  return HANDLE.test(handle) ? handle : null;
};

/** the handle in a TikTok post link (tiktok.com/@name/video/<id>) */
export const handleFromPostUrl = (url?: string | null) => {
  const match = /tiktok\.com\/@([^/?#]+)/i.exec(url || '');
  return match ? normalizeHandle(match[1]) : null;
};

/** the handle the newest post of a feed carries (feeds are newest first) */
export const handleFromFeed = (feed: { platform_url?: string | null }[]) => {
  for (const post of feed) {
    const handle = handleFromPostUrl(post.platform_url);
    if (handle) {
      return handle;
    }
  }
  return null;
};

/** the channel's page on its platform, or null without a handle */
export const channelUrl = (
  identifier: string,
  handle?: string | null
): string | null => {
  const clean = normalizeHandle(handle);
  if (!clean) {
    return null;
  }
  switch (identifier) {
    case 'tiktok':
    case 'tiktok_business':
      return `https://www.tiktok.com/@${clean}`;
    case 'instagram':
      return `https://www.instagram.com/${clean}/`;
    case 'youtube':
      return `https://www.youtube.com/@${clean}`;
    default:
      return null;
  }
};
