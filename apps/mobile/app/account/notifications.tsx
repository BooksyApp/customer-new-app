import React from 'react';
import { router } from 'expo-router';
import { Page, SignedOut, useSession } from '@/components/acct';
import { BellEmptyBody, useShowcase } from '@/components/acct-hero';
import { useI18n } from '@/i18n';

/** F93 Bildirişlər: there is no notification feed on the backend yet, so this is the designed empty state plus a link to the notification settings. */
export default function Notifications() {
  const { t: tr } = useI18n(); const s = useSession();
  const salons = useShowcase(3, !!s);
  if (!s) return <SignedOut title={tr('acNotifs')} icon="bell" />;
  return (
    <Page title={tr('acNotifs')} mesh>
      <BellEmptyBody salons={salons} onSettings={() => router.push('/account/settings' as any)} />
    </Page>
  );
}
