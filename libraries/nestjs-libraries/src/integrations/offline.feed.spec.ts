import { test } from 'node:test';
import assert from 'node:assert/strict';
import { offlineFeedPost } from './offline.feed';

const row = {
  platformPostId: 'DgYq-89hcj9',
  postedAt: new Date('2026-11-30T22:15:00Z'),
  url: 'https://www.instagram.com/reel/DgYq-89hcj9/',
  caption: '96 on a par 72 is not a 24 handicap.',
  thumbnail: 'https://cdn.example/cover.jpg',
  metrics: { views: 1008, likes: 37, comments: 0, saves: 2, junk: 5 },
};

test('the numbers of a profile post land under the paths of the platform feed', () => {
  const post = offlineFeedPost(
    {
      metrics: [
        { path: 'views', label: 'Aufrufe' },
        { path: 'reach', label: 'Reichweite' },
        { path: 'likes', label: 'Likes' },
        { path: 'comments', label: 'Kommentare' },
        { path: 'shares', label: 'Geteilt' },
        { path: 'saved', label: 'Gespeichert' },
      ],
    },
    row
  );
  assert.deepEqual(post.metrics, {
    views: 1008,
    likes: 37,
    comments: 0,
    saved: 2,
  });
  assert.deepEqual(post.media, [{ thumbnail_url: 'https://cdn.example/cover.jpg' }]);
  assert.equal(post.posted_at, '2026-11-30T22:15:00.000Z');
});

test('nested metric paths and unknown platforms', () => {
  assert.deepEqual(
    offlineFeedPost(
      { metrics: [{ path: 'public_metrics.like_count', label: 'Likes' }] },
      row
    ).metrics,
    { public_metrics: { like_count: 37 } }
  );
  assert.deepEqual(offlineFeedPost(undefined, row).metrics, {});
});
