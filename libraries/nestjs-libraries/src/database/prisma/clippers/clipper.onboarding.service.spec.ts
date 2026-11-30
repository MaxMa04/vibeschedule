import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ClipperOnboardingService } from './clipper.onboarding.service';

interface Channel {
  id: string;
  internalId: string;
  name: string;
  customName: string | null;
  profile: string | null;
  picture: string | null;
  disabled: boolean;
  deletedAt: Date | null;
  appId: string | null;
  clipPostsPerDay: number;
  app: null;
  manualOnly?: boolean;
  clipFeeCents?: number;
  users?: string[];
}

// one clipper with these accounts, the channels in the workspace and the
// planned posts per channel
const setup = (
  profiles: { name?: string; username?: string; avatar?: string }[],
  channels: Channel[] = [],
  posts: Record<string, number> = {}
) => {
  const accounts = profiles.map((profile, position) => ({
    id: `acc${position}`,
    userId: 'clipper',
    position,
    name: profile.name ?? null,
    username: profile.username ?? null,
    bio: null,
    avatar: profile.avatar ?? null,
    topic: null,
    searchTerms: null,
    // set up outside the app long ago: connecting is open
    createdOn: new Date('2026-01-01T12:00:00Z'),
    warmups: [
      new Date('2026-01-01T12:00:00Z'),
      new Date('2026-01-02T12:00:00Z'),
      new Date('2026-01-03T12:00:00Z'),
    ],
    fypOkAt: new Date('2026-01-04T12:00:00Z'),
    integrationId: null as string | null,
    app: null,
    tasks: [],
  }));
  const rows = () =>
    accounts.map((a) => ({
      ...a,
      integration: channels.find((c) => c.id === a.integrationId) || null,
    }));
  const merged: string[] = [];
  const repository = {
    clipperMember: async () => ({ clipperAccounts: profiles.length }),
    accounts: async () => rows(),
    getAccount: async (_org: string, id: string) =>
      rows().find((a) => a.id === id) || null,
    createAccounts: async () => undefined,
    deleteAccounts: async () => undefined,
    // not the first time: the rows were there before
    userChannelIds: async () => [],
    linkChannel: async (accountId: string, integrationId: string) => {
      accounts.forEach((a) => {
        if (a.integrationId === integrationId) a.integrationId = null;
      });
      accounts.find((a) => a.id === accountId)!.integrationId = integrationId;
    },
    ensurePendingChannel: async (
      _org: string,
      account: { id: string; userId: string },
      data: Omit<Channel, 'id'>
    ) => {
      let channel = channels.find((c) => c.internalId === data.internalId);
      if (!channel) {
        channel = {
          ...data,
          id: `ch-${account.id}`,
          customName: null,
          disabled: false,
          deletedAt: null,
          clipPostsPerDay: 1,
          app: null,
          manualOnly: true,
          users: [account.userId],
        };
        channels.push(channel);
      }
      await repository.linkChannel(account.id, channel.id);
      return channel.id;
    },
    updatePendingChannel: async (id: string, data: Partial<Channel>) => {
      Object.assign(channels.find((c) => c.id === id)!, data);
    },
    mergePendingChannel: async (pendingId: string, channelId: string) => {
      merged.push(`${pendingId}->${channelId}`);
      channels.splice(
        channels.findIndex((c) => c.id === pendingId),
        1
      );
    },
    pendingChannelUnused: async (id: string) => !posts[id],
    removePendingChannels: async () => undefined,
    postedSince: async () => [],
    generalTasks: async () => [],
    updateAccount: async (id: string, data: Record<string, unknown>) => {
      Object.assign(accounts.find((a) => a.id === id)!, data);
    },
    deleteAccountTasks: async () => undefined,
    setChannelApp: async () => undefined,
  };
  const service = new ClipperOnboardingService(
    repository as never,
    {} as never
  );
  const clipper = { id: 'clipper', role: 'CLIPPER' } as never;
  return { service, accounts, channels, merged, clipper };
};

const connected = (id: string, internalId = `spc_${id}`): Channel => ({
  id,
  internalId,
  name: id,
  customName: null,
  profile: id,
  picture: null,
  disabled: false,
  deletedAt: null,
  appId: null,
  clipPostsPerDay: 1,
  app: null,
});

test('every account has a pending channel before it is connected', async () => {
  const { service, channels, clipper } = setup([
    { name: 'Felix', username: 'felix.bulkt', avatar: 'https://r2/felix.jpg' },
    {},
  ]);
  const state = await service.state('org', clipper);
  assert.equal(channels.length, 2);
  assert.deepEqual(
    channels.map((c) => [c.internalId, c.name, c.profile, c.picture]),
    [
      ['pending:acc0', 'Felix', 'felix.bulkt', 'https://r2/felix.jpg'],
      ['pending:acc1', 'Account 2', null, null],
    ]
  );
  // by hand, the SOP fee, the clipper responsible
  assert.equal(channels[0].manualOnly, true);
  assert.equal(channels[0].clipFeeCents, 3000);
  assert.deepEqual(channels[0].users, ['clipper']);

  // still to connect, the channel is there to plan posts on
  const [first] = state!.accounts;
  assert.equal(first.plan.stage, 'connect');
  assert.equal(first.channel?.id, 'ch-acc0');
  assert.equal(first.channel?.pending, true);
  assert.equal(first.rebrand, false);
  assert.equal(first.channel?.url, null);

  // a second load changes nothing
  await service.state('org', clipper);
  assert.equal(channels.length, 2);
});

test('the pending channel follows the profile we hand out', async () => {
  const { service, channels, accounts, clipper } = setup([{ name: 'Felix' }]);
  await service.state('org', clipper);
  accounts[0].name = 'Deniz';
  accounts[0].username = 'deniz';
  await service.state('org', clipper);
  assert.deepEqual([channels[0].name, channels[0].profile], ['Deniz', 'deniz']);
});

test('a connected account has no pending channel', async () => {
  const { service, channels, accounts, clipper } = setup(
    [{ username: 'owen' }],
    [connected('c1')]
  );
  accounts[0].integrationId = 'c1';
  const state = await service.state('org', clipper);
  assert.equal(channels.length, 1);
  assert.equal(state!.accounts[0].plan.stage, 'active');
  assert.equal(state!.accounts[0].channel?.pending, false);
});

test('a channel handed over later takes the planned posts of the pending one', async () => {
  const { service, channels, accounts, merged } = setup([{}, {}]);
  await service.ensureAccounts('org', 'clipper');
  channels.push(connected('real'));
  await service.channelArrived('org', 'clipper', 'real');
  assert.deepEqual(merged, ['ch-acc0->real']);
  assert.equal(accounts[0].integrationId, 'real');
  assert.equal(accounts[1].integrationId, 'ch-acc1');
});

test('the adopted channel is already in place after the sync', async () => {
  const { service, channels, accounts, merged } = setup([{}]);
  await service.ensureAccounts('org', 'clipper');
  // IntegrationService.sync put the PfM id on the pending channel
  channels[0].internalId = 'spc_1';
  await service.channelArrived('org', 'clipper', 'ch-acc0', 'acc0');
  assert.deepEqual(merged, []);
  assert.equal(accounts[0].integrationId, 'ch-acc0');
  assert.equal(channels.length, 1);
});

test('starting over keeps a pending channel with its posts', async () => {
  const { service, accounts } = setup([{}]);
  await service.ensureAccounts('org', 'clipper');
  await service.restart('org', 'acc0');
  assert.equal(accounts[0].integrationId, 'ch-acc0');
  assert.equal(accounts[0].createdOn, null);
});

test('starting over after a lost account gives the new one a pending channel', async () => {
  const { service, accounts, channels } = setup([{}], [connected('lost')]);
  accounts[0].integrationId = 'lost';
  await service.restart('org', 'acc0');
  assert.equal(accounts[0].integrationId, 'ch-acc0');
  assert.equal(channels.find((c) => c.id === 'ch-acc0')?.internalId, 'pending:acc0');
});

test('reading one account gives it its pending channel', async () => {
  const { service, channels } = setup([{ username: 'owen.eats.big' }]);
  const account = await service.account('org', 'acc0');
  assert.equal(account.channel?.id, 'ch-acc0');
  assert.equal(account.channel?.pending, true);
  assert.equal(channels.length, 1);
});
