// TikTok sometimes cannot fetch the media from our bucket at the moment it
// publishes (photo_pull_failed, video_pull_failed) or fails on its own side
// (internal). The same post goes through on a second try, so such a failure
// sends the post to PfM once more, RETRY_DELAY_MINUTES later, before it shows
// as an error. Every other reason (spam risk, format checks, revoked access)
// fails the same way again and is shown right away.
export const TRANSIENT_FAIL_REASONS = [
  'photo_pull_failed',
  'video_pull_failed',
  'internal',
] as const;

export const MAX_PFM_RETRIES = 1;
export const RETRY_DELAY_MINUTES = 10;

/** the TikTok fail reason in a PfM error ("… Fail reason: photo_pull_failed") */
export const failReason = (error: string | null | undefined) =>
  /fail reason:\s*([a-z_]+)/i.exec(error || '')?.[1].toLowerCase() ?? null;

/**
 * When a failed post goes to PfM again, or null when the failure is final:
 * the reason is not transient or the post was already retried.
 */
export const retryAt = (
  error: string | null | undefined,
  retries: number,
  now: Date
): Date | null => {
  const reason = failReason(error);
  if (
    retries >= MAX_PFM_RETRIES ||
    !reason ||
    !(TRANSIENT_FAIL_REASONS as readonly string[]).includes(reason)
  ) {
    return null;
  }
  return new Date(now.getTime() + RETRY_DELAY_MINUTES * 60_000);
};
