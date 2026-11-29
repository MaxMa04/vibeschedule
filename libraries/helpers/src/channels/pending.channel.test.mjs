import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isPendingChannel,
  pendingAccountId,
  pendingInternalId,
  postsByHand,
} from './pending.channel.ts';

test('an onboarding account has a pending channel until PfM knows it', () => {
  const id = pendingInternalId('acc1');
  assert.equal(id, 'pending:acc1');
  assert.equal(isPendingChannel(id), true);
  assert.equal(isPendingChannel({ internalId: id }), true);
  assert.equal(pendingAccountId(id), 'acc1');
  assert.equal(pendingAccountId({ internalId: id }), 'acc1');
});

test('a PfM id is a connected channel', () => {
  for (const channel of ['spc_123', { internalId: 'spc_123' }, '', null]) {
    assert.equal(isPendingChannel(channel), false);
    assert.equal(pendingAccountId(channel), null);
  }
  assert.equal(pendingAccountId('pending:'), null);
});

test('a pending channel is always posted by hand', () => {
  assert.equal(postsByHand({ internalId: 'pending:a', manualOnly: false }), true);
  assert.equal(postsByHand({ internalId: 'spc_1', manualOnly: true }), true);
  assert.equal(postsByHand({ internalId: 'spc_1', manualOnly: false }), false);
});
