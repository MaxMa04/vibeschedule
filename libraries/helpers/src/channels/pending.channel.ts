// A clipper's onboarding account (ClipperAccount) has its channel before the
// TikTok account is connected, so its posts can be planned from the first
// day. Until Post for Me knows the account, the channel's internalId is
// `pending:<accountId>` instead of a PfM id. The sync that sees the account
// connected through the account's link puts the PfM id in its place
// (IntegrationService.sync), so the channel and its posts stay the same.
// Nothing of a pending channel goes to PfM.
export const PENDING_PREFIX = 'pending:';

type Channel = { internalId: string } | string | null | undefined;

const internalIdOf = (channel: Channel) =>
  typeof channel === 'string' ? channel : channel?.internalId;

/** the internalId of the channel an onboarding account has until it is connected */
export const pendingInternalId = (accountId: string) =>
  `${PENDING_PREFIX}${accountId}`;

/** the channel is not connected to PfM yet */
export const isPendingChannel = (channel: Channel) =>
  !!internalIdOf(channel)?.startsWith(PENDING_PREFIX);

/** the onboarding account a pending channel was made for */
export const pendingAccountId = (channel: Channel) => {
  const id = internalIdOf(channel);
  return id && isPendingChannel(id)
    ? id.slice(PENDING_PREFIX.length) || null
    : null;
};

/** every post of the channel is posted by hand, nothing goes to PfM */
export const postsByHand = (channel: {
  internalId: string;
  manualOnly: boolean;
}) => channel.manualOnly || isPendingChannel(channel);
