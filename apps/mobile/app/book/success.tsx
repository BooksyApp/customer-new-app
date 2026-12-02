import React, { useCallback, useEffect, useMemo } from 'react';
import { BackHandler, Linking, Platform, Share, View } from 'react-native';
import { Pressable } from '@/components/Pressable';
import { Text } from '@/components/Text';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeContext';
import { useI18n } from '@/i18n';
import { Icon } from '@/components/Icon';
import { Button, Photo } from '@/components/ui';
import { dayLong, fill, fmtPrice, monthName, parseIso } from '@/components/booking-ui';
import { useBooking } from '@/lib/booking-state';
import { usePushPerm } from '@/lib/push';
import { afterBookingSuccess } from '@/lib/rate';
import { useSession } from '@/components/acct';
import { aura, font } from '@/theme/tokens';

// Fixed confetti pieces from the frame (position, size, colour).
const CONFETTI = [
  { l: 40, t: 96, w: 10, h: 18, c: '#6f52ed', r: '25deg', round: false },
  { l: 92, t: 160, w: 8, h: 8, c: '#e83e63', r: '0deg', round: true },
  { l: 300, t: 110, w: 12, h: 12, c: '#ffc2cf', r: '-20deg', round: false, bd: '#e83e63' },
  { l: 330, t: 200, w: 9, h: 18, c: '#6f52ed', r: '-35deg', round: false },
  { l: 60, t: 250, w: 14, h: 6, c: '#f2a516', r: '15deg', round: false },
  { l: 270, t: 262, w: 8, h: 8, c: '#1d1730', r: '0deg', round: true },
  { l: 180, t: 76, w: 6, h: 14, c: '#e83e63', r: '60deg', round: false },
  { l: 350, t: 300, w: 7, h: 7, c: '#f2a516', r: '0deg', round: true },
];

/** F10: booking confirmed. */
export default function Success() {
  const { status = '', from = '', salon = '', date = '', time = '', staff = '', total = '', services = '', lines = '' } = useLocalSearchParams<{ status?: string; from?: string; salon: string; date: string; time: string; staff: string; total: string; services: string; lines?: string }>();
  const { t } = useTheme(); const { t: tr, lang } = useI18n(); const ins = useSafeAreaInsets();
  const bk = useBooking(); const push = usePushPerm(useSession()?.email);
  const when = useMemo(() => { if (!date) return ''; const d = parseIso(date); return `${dayLong(date)}, ${d.getDate()} ${monthName(d)}`; }, [date]);

  // One row per service with its own master and time (confirm step sends them as JSON).
  const rows = useMemo(() => { try { const a = JSON.parse(lines || '[]'); return Array.isArray(a) ? (a as { n: string; w: string | null; a: string; b: string | null; c?: string }[]) : []; } catch { return []; } }, [lines]);
  // The salon confirms this one by hand: the customer has sent a request, not got a seat yet.
  const pending = status.toUpperCase() === 'PENDING';
  // Leave the whole booking flow (service list, time, confirm) in one step and land on the Bookings tab, so "back" cannot reopen the
  // finished flow. The selection is not reset here: the /book stack unmounts with it, and emptying it while the earlier steps are still
  // mounted made the time step redirect to the service list (build 46 bug). Bookings reloads itself through the 'bookings' invalidation.
  const done = useCallback(() => { router.dismissTo('/(tabs)/bookings' as any); void afterBookingSuccess(); }, []);
  // Android back / iOS swipe on this screen do the same: never back into the time or confirm step of a booking that is already made.
  useEffect(() => { if (Platform.OS !== 'android') return; const sub = BackHandler.addEventListener('hardwareBackPress', () => { done(); return true; }); return () => sub.remove(); }, [done]);
  return (
    <View style={{ flex: 1, backgroundColor: t.canvas }}>
      <LinearGradient colors={[...aura]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 520 }} />
      {CONFETTI.map((c, i) => (
        <View key={i} style={{ position: 'absolute', left: c.l, top: c.t + ins.top, width: c.w, height: c.h, borderRadius: c.round ? c.w / 2 : 3, backgroundColor: c.c, transform: [{ rotate: c.r }], ...(c.bd ? { borderWidth: 2, borderColor: c.bd } : null) }} />
      ))}
      <View style={{ flex: 1, paddingTop: ins.top + 120, paddingHorizontal: 16, paddingBottom: ins.bottom + 16 }}>
        <View style={{ width: 118, height: 118, borderRadius: 59, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', backgroundColor: t.violet }}>
          <Icon name={pending ? 'clock' : 'check'} size={44} color="#fff" />
        </View>
        <Text style={{ fontFamily: font.x, fontSize: 32, letterSpacing: -0.8, color: t.ink, textAlign: 'center', marginTop: 28 }}>{pending ? 'Sorğunuz göndərildi' : tr('bkDoneTitle')}</Text>
        <Text style={{ fontFamily: font.s, fontSize: 15, lineHeight: 21, color: t.muted, textAlign: 'center', marginTop: 8 }}>
          {pending ? 'Salon təsdiqləyən kimi xəbər verəcəyik' : fill(tr('bkDoneLead'), { who: staff || salon, when, time })}
        </Text>

        <View style={{ marginTop: 24, backgroundColor: t.surface, borderRadius: 24, padding: 16, borderWidth: 1, borderColor: t.line }}>
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
            <Photo uri={bk.salon?.coverUrl} name={salon} w={92} style={{ width: 48, height: 48, borderRadius: 24, flexShrink: 0 }} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text numberOfLines={2} style={{ fontFamily: font.b, fontSize: 15, color: t.ink }}>{salon}</Text>
              <Text numberOfLines={2} style={{ fontFamily: font.s, fontSize: 12.5, color: t.muted, marginTop: 2 }}>{rows.length ? `${fmtPrice(Number(total), from === '1', null, lang)}, ${tr('bkPayAtSalonShort')}` : `${services} · ${fmtPrice(Number(total), from === '1', null, lang)}, ${tr('bkPayAtSalonShort')}`}</Text>
            </View>
          </View>
          {rows.length > 0 && (
            <View style={{ marginTop: 12, gap: 8 }}>
              {rows.map((r, i) => (
                <React.Fragment key={i}>
                {!!r.c && rows[i - 1]?.c !== r.c && <Text numberOfLines={2} style={{ fontFamily: font.b, fontSize: 14.5, color: t.ink, marginTop: i ? 4 : 0 }}>{r.c}</Text>}
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text numberOfLines={2} style={{ fontFamily: font.b, fontSize: 14, color: t.ink }}>{r.n}</Text>
                    {!!r.w && <Text numberOfLines={1} style={{ fontFamily: font.s, fontSize: 12.5, color: t.muted }}>{r.w}</Text>}
                  </View>
                  <Text style={{ fontFamily: font.b, fontSize: 14, color: t.ink, flexShrink: 0 }}>{r.b ? `${r.a}–${r.b}` : r.a}</Text>
                </View>
                </React.Fragment>
              ))}
            </View>
          )}
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
            <Act icon="cal" label={tr('bkAddToCal')} disabled />
            <Act icon="route" label={tr('bkRoute')} onPress={() => Linking.openURL(`https://maps.google.com/?q=${encodeURIComponent(salon)}`).catch(() => {})} />
            <Act icon="send" label={tr('bkSendFriend')} onPress={() => Share.share({ message: `${salon} · ${when} ${time}` }).catch(() => {})} />
          </View>
        </View>

        {/* Only while notifications are still off: once they are on, reminders simply arrive and there is nothing to ask. */}
        {(push.perm === 'ask' || push.perm === 'settings') && (
          <Pressable onPress={() => { void push.enable(); }} accessibilityRole="button" accessibilityLabel={tr('bkRemindQ')}
            style={{ marginTop: 12, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 20, backgroundColor: t.surface, borderWidth: 1, borderColor: t.line }}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={{ fontFamily: font.b, fontSize: 14, color: t.ink }}>{tr('bkRemindQ')}</Text>
              <Text style={{ fontFamily: font.s, fontSize: 12.5, lineHeight: 17, color: t.muted, marginTop: 2 }}>{tr('bkRemindText')}</Text>
            </View>
            <View style={{ height: 36, paddingHorizontal: 14, borderRadius: 18, backgroundColor: t.violet, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontFamily: font.b, fontSize: 13.5, color: '#fff' }}>{push.perm === 'settings' ? 'Ayarlar' : 'Aç'}</Text>
            </View>
          </Pressable>
        )}

        <View style={{ flex: 1 }} />
        <Button kind="ink" label={tr('bkSeeBookings')} onPress={done} style={{ width: '100%' }} />
      </View>
    </View>
  );
}

function Act({ icon, label, onPress, disabled }: { icon: string; label: string; onPress?: () => void; disabled?: boolean }) {
  const { t } = useTheme();
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }}
      style={{ flex: 1, alignItems: 'center', gap: 6, minHeight: 44, opacity: disabled ? 0.5 : 1 }}>
      <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: t.vsoft, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={18} color={t.vtext} />
      </View>
      <Text style={{ fontFamily: font.s, fontSize: 12, color: t.ink, textAlign: 'center' }}>{label}</Text>
    </Pressable>
  );
}
