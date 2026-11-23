import React from 'react';
import { router } from 'expo-router';
import { Empty, Page, SignedOut, useSession } from '@/components/acct';
import { Pressable } from '@/components/Pressable';
import { Text } from '@/components/Text';
import { useTheme } from '@/theme/ThemeContext';
import { useI18n } from '@/i18n';
import { font } from '@/theme/tokens';

/** F93 Bildirişlər: there is no notification feed on the backend yet, so this is the designed empty state plus a link to the notification settings. */
export default function Notifications() {
  const { t } = useTheme(); const { t: tr } = useI18n(); const s = useSession();
  if (!s) return <SignedOut title={tr('acNotifs')} icon="bell" />;
  return (
    <Page title={tr('acNotifs')} mesh>
      <Empty icon="bell" title={tr('acNotifEmpty')} text={tr('acNotifEmptyS')} />
      <Pressable onPress={() => router.push('/account/settings' as any)} accessibilityRole="link" style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ fontFamily: font.b, fontSize: 15, color: t.vtext }}>{tr('acNotifSettings')}</Text>
      </Pressable>
    </Page>
  );
}
