// Post creation through the public API (per workspace), login and the public
// clipper application (per client). Marking a manual post as posted creates
// nothing, an import that closes many posts must not use up the hour.
export const isThrottled = (method: string, url: string) =>
  method === 'POST' &&
  ((url.includes('/public/v1/posts') &&
    !/\/public\/v1\/posts\/[^/?]+\/posted(\?|$)/.test(url)) ||
    url.startsWith('/auth/login') ||
    url.startsWith('/clipping/apply'));
