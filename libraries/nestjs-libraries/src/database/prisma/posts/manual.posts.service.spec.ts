import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ManualPostsService } from './manual.posts.service';

// one manual post on an Instagram channel without a connection, what the
// repository is asked and what it saves
const setup = () => {
  const post = {
    id: 'p1',
    organizationId: 'org',
    integrationId: 'c1',
    state: 'QUEUE' as string,
    publishDate: new Date('2026-12-01T16:00:00Z'),
    postedAt: null as Date | null,
    postedById: null as string | null,
    releaseURL: null as string | null,
    releaseId: null as string | null,
    content: '<p>Caption</p>',
    image: '[]',
    integration: {
      id: 'c1',
      name: 'Tourform',
      internalId: 'offline:x',
      picture: null,
      providerIdentifier: 'instagram',
    },
  };
  const lookups: (string[] | undefined)[] = [];
  const repository = {
    getManualPost: async (
      _org: string,
      id: string,
      integrationIds: string[] | undefined
    ) => {
      lookups.push(integrationIds);
      return id === post.id ? { ...post } : null;
    },
    update: async (_id: string, data: Partial<typeof post>) => {
      Object.assign(post, data);
    },
    // without a link the service looks for the platform post in the feed
    getUnlinkedManualPosts: async () => [],
  };
  const integrations = {
    feedPage: async () => ({ data: [], meta: { next: null } }),
  };
  const service = new ManualPostsService(
    repository as never,
    integrations as never
  );
  return { post, lookups, service };
};

test('the public API marks a manual post as posted for the whole workspace', async () => {
  const { post, lookups, service } = setup();
  const view = await service.markPosted(
    'org',
    null,
    'p1',
    'https://www.instagram.com/reel/abc/'
  );
  assert.deepEqual(lookups[0], undefined);
  assert.equal(post.state, 'PUBLISHED');
  assert.ok(post.postedAt);
  assert.equal(post.postedById, null);
  assert.equal(post.releaseURL, 'https://www.instagram.com/reel/abc/');
  assert.equal(view.state, 'PUBLISHED');
});

test('the public API takes the mark back', async () => {
  const { post, service } = setup();
  await service.markPosted('org', null, 'p1');
  await service.unmarkPosted('org', null, 'p1');
  assert.equal(post.state, 'QUEUE');
  assert.equal(post.postedAt, null);
});

test('an unknown post is not found', async () => {
  const { service } = setup();
  await assert.rejects(service.markPosted('org', null, 'nope'), /nicht gefunden/);
});
