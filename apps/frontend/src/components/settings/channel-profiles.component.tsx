'use client';

import { useState } from 'react';
import { useSWRConfig } from 'swr';
import { RefreshCwIcon, TriangleAlertIcon, UserRoundIcon } from 'lucide-react';
import { useFetch } from '@vibeschedule/helpers/utils/custom.fetch';
import { useToaster } from '@vibeschedule/react/toaster/toaster';
import { useT } from '@vibeschedule/react/translation/get.transation.service.client';
import { responseMessage } from '@vibeschedule/frontend/lib/response-message';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@vibeschedule/frontend/components/ui/card';
import { Button } from '@vibeschedule/frontend/components/ui/button';
import { Spinner } from '@vibeschedule/frontend/components/ui/spinner';

interface Refreshed {
  id: string;
  before: string;
  name: string;
  picture: string | null;
  ok: boolean;
  error?: string;
}

// PfM knows name and picture of a TikTok account only from the moment it was
// connected. An admin takes the current ones from TikTok here, nothing runs
// by itself (CLI: integrations:refresh-profiles, integrations:profile).
export const ChannelProfilesComponent = () => {
  const t = useT();
  const fetch = useFetch();
  const toaster = useToaster();
  const { mutate } = useSWRConfig();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Refreshed[] | null>(null);

  const refresh = async () => {
    setBusy(true);
    const response = await fetch('/integrations/refresh-profiles', {
      method: 'POST',
      body: JSON.stringify({}),
    });
    setBusy(false);
    if (!response.ok) {
      toaster.show(
        (await responseMessage(response)) || t('channel_profiles_failed'),
        'warning'
      );
      return;
    }
    const { channels } = (await response.json()) as { channels: Refreshed[] };
    setResult(channels);
    mutate(() => true);
    const failed = channels.filter((channel) => !channel.ok).length;
    toaster.show(
      failed
        ? t('channel_profiles_partly', { count: failed })
        : t('channel_profiles_done', { count: channels.length }),
      failed ? 'warning' : 'success'
    );
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('channel_profiles_title')}</CardTitle>
        <CardDescription>{t('channel_profiles_description')}</CardDescription>
        <CardAction>
          <Button
            variant="outline"
            className="h-10 md:h-8"
            disabled={busy}
            onClick={refresh}
          >
            {busy ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <RefreshCwIcon data-icon="inline-start" />
            )}
            {t('channel_profiles_button')}
          </Button>
        </CardAction>
      </CardHeader>
      {result && (
        <CardContent>
          {result.length ? (
            <ul className="flex flex-col divide-y">
              {result.map((channel) => (
                <li
                  key={channel.id}
                  className="flex items-center gap-3 py-2 text-sm"
                >
                  {channel.picture ? (
                    <img
                      src={channel.picture}
                      alt=""
                      className="size-8 shrink-0 rounded-full border object-cover"
                    />
                  ) : (
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-full border bg-muted">
                      <UserRoundIcon className="size-4 text-muted-foreground" />
                    </span>
                  )}
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate font-medium">{channel.name}</span>
                    {channel.ok ? (
                      channel.before !== channel.name && (
                        <span className="truncate text-muted-foreground">
                          {t('channel_profiles_was', { name: channel.before })}
                        </span>
                      )
                    ) : (
                      <span className="flex items-center gap-1 text-destructive">
                        <TriangleAlertIcon className="size-3.5 shrink-0" />
                        <span className="truncate">{channel.error}</span>
                      </span>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">
              {t('channel_profiles_none')}
            </p>
          )}
        </CardContent>
      )}
    </Card>
  );
};
