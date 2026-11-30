'use client';

import { FC } from 'react';
import { UserRoundIcon } from 'lucide-react';
import { useT } from '@vibeschedule/react/translation/get.transation.service.client';
import { cn } from '@vibeschedule/frontend/lib/utils';
import type { OnboardingAccount } from '@vibeschedule/frontend/components/clippers/clipper.types';

type T = ReturnType<typeof useT>;

// A connected account shows itself as it really is on TikTok (its picture,
// its @, else its display name), however the clipper named it. Before it is
// connected it shows the profile we hand out.
const connectedChannel = (account: OnboardingAccount) =>
  account.channel && !account.channel.pending ? account.channel : null;

export const accountLabel = (account: OnboardingAccount, t: T) => {
  const connected = connectedChannel(account);
  if (account.channel?.handle) {
    return `@${account.channel.handle}`;
  }
  if (connected) {
    return connected.name;
  }
  return account.profile.username
    ? `@${account.profile.username}`
    : t('start_account', { number: account.position + 1 });
};

export const accountPicture = (account: OnboardingAccount) =>
  connectedChannel(account)?.picture || account.profile.avatar;

/** the account's picture; a tap opens its TikTok page once the handle is known */
export const AccountAvatar: FC<{
  account: OnboardingAccount;
  className?: string;
}> = ({ account, className }) => {
  const t = useT();
  const picture = accountPicture(account);
  const url = account.channel?.url;
  const avatar = picture ? (
    <img
      src={picture}
      alt=""
      className="size-full rounded-full border object-cover"
    />
  ) : (
    <span className="flex size-full items-center justify-center rounded-full border bg-muted">
      <UserRoundIcon className="size-4 text-muted-foreground" />
    </span>
  );
  const box = cn('size-9 shrink-0 rounded-full', className);
  return url ? (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      title={t('account_open_tiktok', { label: accountLabel(account, t) })}
      aria-label={t('account_open_tiktok', { label: accountLabel(account, t) })}
      className={cn(
        box,
        'outline-none transition-opacity hover:opacity-80 focus-visible:ring-2 focus-visible:ring-ring active:opacity-70'
      )}
    >
      {avatar}
    </a>
  ) : (
    <span className={box}>{avatar}</span>
  );
};
