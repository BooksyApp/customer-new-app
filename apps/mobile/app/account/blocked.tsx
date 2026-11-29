import React, { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { router } from 'expo-router';
import { Pressable } from '@/components/Pressable';
import { Text } from '@/components/Text';
import { Ring, Skeleton } from '@/components/ui';
import { Empty, Group, Page, SignedOut, useLoad, useSession } from '@/components/acct';
import { useTheme } from '@/theme/ThemeContext';
import { useI18n } from '@/i18n';
import { font } from '@/theme/tokens';
import { modApi, unblock, type Block } from '@/lib/moderation';

/** Ayarlar → Bloklananlar: salons the customer blocked and review authors they hid, each with "Bloku aç" (Guideline 1.2). */
export default function Blocked() {
  const { t } = useTheme(); const { t: tr } = useI18n(); const s = useSession();
  const list = useLoad(modApi.blocks);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState(false);
  if (!s) return <SignedOut title={tr('stBlocked')} icon="lock" />;
  const rows = list.d ?? [];
  const undo = async (b: Block) => {
    setBusy(b.id); setErr(false);
    // Optimistic: the row goes at once and every screen shows the content again; a failure puts the row back.
    const before = list.d;
    list.setD((c) => (c ?? []).filter((x) => x.id !== b.id));
    try { await unblock(s.token, b); }
    catch { list.setD(before); setErr(true); }
    finally { setBusy(null); }
  };
  return (
    <Page title={tr('stBlocked')} sub={tr('stBlockedSub')}>
      {list.loading ? <Skeleton w="100%" h={160} r={16} style={{ marginTop: 12 }} />
        : list.err ? <Empty icon="lock" title={tr('acLoadFail')} cta={tr('acRetry')} onCta={list.reload} />
        : rows.length === 0 ? <Empty icon="lock" title={tr('blEmptyT')} text={tr('blEmptyS')} />
        : (
          <Group style={{ marginTop: 12 }}>
            {rows.map((b) => {
              const name = b.name || (b.targetType === 'USER' ? tr('blHiddenUser') : tr('mdThisSalon'));
              const open = b.targetType === 'SALON' && b.salonId ? () => router.push({ pathname: '/salon/[id]', params: { id: b.salonId! } } as any) : undefined;
              return (
                <View key={b.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64 }}>
                  <Pressable onPress={open} disabled={!open} noScale accessibilityRole={open ? 'button' : undefined} accessibilityLabel={name} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <Ring size={40} name={name} flat />
                    <View style={{ flex: 1 }}>
                      <Text numberOfLines={1} style={{ fontFamily: font.b, fontSize: 15, color: t.ink }}>{name}</Text>
                      <Text style={{ fontFamily: font.m, fontSize: 12.5, color: t.muted, marginTop: 1 }}>{b.targetType === 'SALON' ? tr('blSalon') : tr('blUser')}</Text>
                    </View>
                  </Pressable>
                  <Pressable onPress={() => undo(b)} disabled={busy === b.id} accessibilityRole="button" accessibilityLabel={`${tr('mdUnblock')}: ${name}`}
                    style={{ height: 36, paddingHorizontal: 14, borderRadius: 18, borderWidth: 1, borderColor: t.line, backgroundColor: t.surface, alignItems: 'center', justifyContent: 'center', minWidth: 96 }}>
                    {busy === b.id ? <ActivityIndicator color={t.ink} /> : <Text style={{ fontFamily: font.b, fontSize: 13.5, color: t.ink }}>{tr('mdUnblock')}</Text>}
                  </Pressable>
                </View>
              );
            })}
          </Group>
        )}
      {err ? <Text style={{ fontFamily: font.s, fontSize: 13, color: t.gink, marginTop: 10 }}>{tr('mdFail')}</Text> : null}
    </Page>
  );
}
