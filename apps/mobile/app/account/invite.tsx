import React, { useState } from 'react';
import { View } from 'react-native';
import { Text } from '@/components/Text';
import { Icon } from '@/components/Icon';
import { Button, MeshBg, Skeleton } from '@/components/ui';
import { Empty, HSec, Page, SignedOut, Tag, useLoad, useSession } from '@/components/acct';
import { useTheme } from '@/theme/ThemeContext';
import { useI18n } from '@/i18n';
import { font } from '@/theme/tokens';
import * as A from '@/lib/api-account';
import { copyText, shareText } from '@/lib/share';
import { inviteUrl } from '@/lib/referral';
import { fill } from '@/components/booking-ui';

/** F46 Dəvət et: code, copy, share sheet, invites with status. */
export default function Invite() {
  const { t } = useTheme(); const { t: tr } = useI18n(); const s = useSession();
  const r = useLoad(A.referral); const [done, setDone] = useState(false); const feat = A.useFeatures();
  if (!s) return <SignedOut title={tr('acInvite')} />;
  if (feat?.flag('platform_referral') === false) return <Page title={tr('acInvite')}><Empty icon="users" title={tr('acSoonBadge')} text={tr('acSoonFeat')} /></Page>;
  const code = r.d?.code ?? '';
  const msg = `${fill(tr('acInvShare'), { c: code })}\n${inviteUrl(code)}`;
  return (
    <Page title={tr('acInvite')} mesh>
      <View style={{ alignItems: 'center', marginTop: 14, marginBottom: 10 }}>
        <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: t.violet, alignItems: 'center', justifyContent: 'center', boxShadow: '0 10px 24px -8px rgba(91,63,214,.6)' } as any}><Icon name="heart" size={24} color="#fff" /></View>
      </View>
      <Text style={{ textAlign: 'center', fontFamily: font.x, fontSize: 26, letterSpacing: -0.8, lineHeight: 30, color: t.ink }}>{tr('acInvTitle')}</Text>
      <Text style={{ textAlign: 'center', fontFamily: font.m, fontSize: 14, lineHeight: 20, color: t.muted, marginTop: 6 }}>{tr('acInvText')}</Text>
      {r.err ? <Empty icon="users" title={tr('acLoadFail')} cta={tr('acRetry')} onCta={r.reload} /> : r.loading ? <Skeleton w="100%" h={58} r={16} style={{ marginTop: 14 }} /> : (
        <View style={{ height: 58, borderRadius: 16, backgroundColor: t.surface, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 18, paddingRight: 8, marginTop: 14, borderWidth: 1.5, borderStyle: 'dashed', borderColor: t.dark ? '#6f52ed' : '#b9a6ff' }}>
          <Text selectable style={{ fontFamily: font.x, fontSize: 22, letterSpacing: 1.8, color: t.ink }}>{code}</Text>
          <Button size="sm" kind="soft" label={done ? tr('acCopied') : tr('acCopy')} onPress={async () => { if (await copyText(code)) { setDone(true); setTimeout(() => setDone(false), 1800); } }} />
        </View>)}
      <Button label={tr('acInvSend')} disabled={!code} onPress={() => shareText(msg)} style={{ marginTop: 10, width: '100%' }} />
      <HSec title={tr('acInvites')} style={{ marginTop: 16 }} />
      {(r.d?.invites ?? []).length === 0 && !r.loading ? <Text style={{ fontFamily: font.s, fontSize: 13.5, color: t.muted }}>{tr('acInvEmpty')}</Text> : (r.d?.invites ?? []).map((i, k) => {
        const joined = /QUALIF|JOIN|PAID|BOOK|REWARD/i.test(i.status);
        return (
          <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: t.line }}>
            <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: t.vsoft, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontFamily: font.x, fontSize: 16, color: t.vtext }}>{(i.name || '?').trim()[0]?.toUpperCase()}</Text></View>
            <Text style={{ flex: 1, fontFamily: font.b, fontSize: 14.5, color: t.ink }} numberOfLines={1}>{i.name}</Text>
            <Tag kind={joined ? 'ok' : 's'} label={joined ? tr('acJoined') : tr('acWaiting')} />
          </View>);
      })}
    </Page>
  );
}
