import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PostsService } from './posts.service';
import { PfmPostResult } from '@vibeschedule/nestjs-libraries/integrations/pfm.client';

const PULL_FAILED =
  'TikTok publication could not be confirmed. Status: FAILED. Fail reason: photo_pull_failed';

// one scheduled TikTok post at PfM and what the service does with its result
const setup = (pfmRetries = 0) => {
  const post = {
    id: 'p1',
    state: 'QUEUE' as string,
    pfmPostId: 'sp_old',
    pfmRetries,
    publishDate: new Date('2026-11-30T17:00:00Z'),
    content: 'Caption',
    image: JSON.stringify([{ id: 'm1', path: 'https://media/a.jpg' }]),
    settings: JSON.stringify({ __type: 'tiktok', is_draft: true }),
    manual: false,
    error: null as string | null,
    integration: {
      id: 'c1',
      internalId: 'spc_1',
      manualOnly: false,
      providerIdentifier: 'tiktok',
    },
  };
  const created: { scheduled_at: string | null; external_id: string }[] = [];
  const repository = {
    getPostByPfmId: async (pfmPostId: string) =>
      pfmPostId === post.pfmPostId ? { id: post.id } : null,
    getPostForResult: async () => ({ ...post }),
    claimRetry: async (
      _id: string,
      pfmPostId: string,
      retries: number,
      publishDate: Date
    ) => {
      if (pfmPostId !== post.pfmPostId || retries !== post.pfmRetries) {
        return false;
      }
      post.pfmRetries = retries + 1;
      post.publishDate = publishDate;
      return true;
    },
    update: async (_id: string, data: Partial<typeof post>) => {
      Object.assign(post, data);
    },
  };
  const pfm = {
    getPost: async (id: string) => ({ id, status: 'processed' }),
    createPost: async (body: (typeof created)[number]) => {
      created.push(body);
      return { id: `sp_new${created.length}` };
    },
  };
  const service = new PostsService(
    repository as never,
    {} as never,
    pfm as never,
    {} as never
  );
  const fail = (error: string, post_id = post.pfmPostId): PfmPostResult => ({
    post_id,
    social_account_id: 'spc_1',
    success: false,
    error,
    platform_data: null,
  });
  return { service, post, created, fail };
};

test('a photo pull failure goes to PfM again 10 minutes later', async () => {
  const { service, post, created, fail } = setup();
  const before = Date.now();
  await service.applyWebhookResult(fail(PULL_FAILED));

  assert.equal(created.length, 1);
  assert.equal(created[0].external_id, 'p1');
  const at = new Date(created[0].scheduled_at!).getTime();
  assert.ok(at >= before + 10 * 60_000 && at <= Date.now() + 10 * 60_000);
  assert.equal(post.state, 'QUEUE');
  assert.equal(post.pfmPostId, 'sp_new1');
  assert.equal(post.pfmRetries, 1);
  assert.equal(post.publishDate.getTime(), at);
});

test('the same result reported twice retries only once', async () => {
  const { service, created, fail } = setup();
  await service.applyWebhookResult(fail(PULL_FAILED));
  // the late duplicate names the old PfM post, which no longer matches
  await service.applyWebhookResult(fail(PULL_FAILED, 'sp_old'));
  assert.equal(created.length, 1);
});

test('a second failure after the retry shows as an error', async () => {
  const { service, post, created, fail } = setup(1);
  await service.applyWebhookResult(fail(PULL_FAILED));
  assert.equal(created.length, 0);
  assert.equal(post.state, 'ERROR');
  assert.equal(post.error, PULL_FAILED);
});

test('a failure that would repeat shows as an error right away', async () => {
  const { service, post, created, fail } = setup();
  const spam =
    'TikTok publication could not be confirmed. Status: FAILED. Fail reason: spam_risk_too_many_posts';
  await service.applyWebhookResult(fail(spam));
  assert.equal(created.length, 0);
  assert.equal(post.state, 'ERROR');
  assert.equal(post.error, spam);
});
