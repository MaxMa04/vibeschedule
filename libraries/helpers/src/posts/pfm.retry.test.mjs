import test from 'node:test';
import assert from 'node:assert/strict';
import { failReason, retryAt } from './pfm.retry.ts';

const now = new Date('2026-11-30T17:00:00Z');
const pfmError = (reason) =>
  `TikTok publication could not be confirmed. Status: FAILED. Fail reason: ${reason}`;

test('reads the TikTok fail reason from the PfM error', () => {
  assert.equal(failReason(pfmError('photo_pull_failed')), 'photo_pull_failed');
  assert.equal(failReason('Fail reason: Internal'), 'internal');
  assert.equal(failReason('Token expired'), null);
  assert.equal(failReason(null), null);
});

test('a media download or TikTok-side failure goes out again 10 minutes later', () => {
  for (const reason of ['photo_pull_failed', 'video_pull_failed', 'internal']) {
    assert.deepEqual(
      retryAt(pfmError(reason), 0, now),
      new Date('2026-11-30T17:10:00Z')
    );
  }
});

test('only once', () => {
  assert.equal(retryAt(pfmError('photo_pull_failed'), 1, now), null);
});

test('failures that would fail again are shown right away', () => {
  for (const error of [
    pfmError('spam_risk_too_many_posts'),
    pfmError('file_format_check_failed'),
    pfmError('auth_removed'),
    'Instagram: media type not supported',
    null,
  ]) {
    assert.equal(retryAt(error, 0, now), null);
  }
});
