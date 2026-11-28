import React, { useState } from 'react';
import { View } from 'react-native';
import { Pressable } from '@/components/Pressable';
import { Text } from '@/components/Text';
import { Button } from '@/components/ui';
import { BottomSheet } from '@/components/BottomSheet';
import { Field, GLbl, Group, Page, Row, SignedOut, Toggle, useLoad, useSession } from '@/components/acct';
import { useTheme } from '@/theme/ThemeContext';
import { useI18n, type Lang } from '@/i18n';
import { font } from '@/theme/tokens';
import * as A from '@/lib/api-account';
import { signOut, usePushPerm } from '@/lib/push';
import { openAppSettings } from '@/lib/permissions';
import { shareText } from '@/lib/share';

const KEYS: [A.NotifKey, string][] = [['BOOKING_REMINDER', 'acNBookingReminder'], ['BOOKING_CHANGE', 'acNBookingChange'], ['SALON_NEWS', 'acNSalonNews'], ['LOOKS_STORIES', 'acNLooks'], ['MESSAGES', 'acNMessages'], ['SUPPORT_REPLY', 'acNSupport']];
const CH: [keyof A.NotifChannels, string][] = [['push', 'acChPush'], ['email', 'acChEmail'], ['sms', 'acChSms']];

/** F35 Ayarlar: theme previews, language, notifications (per type and channel), consent, password, privacy, sign out. Works signed out for theme and language. */
export default function Settings() {
  const { t, mode, setMode } = useTheme(); const { t: tr, lang, setLang } = useI18n(); const s = useSession();
  const prefs = useLoad(A.notifPrefs); const cons = useLoad(A.consent);
  const [sheet, setSheet] = useState<null | 'pw' | 'privacy' | 'licenses'>(null);
  const [cur, setCur] = useState(''); const [nw, setNw] = useState(''); const [m, setM] = useState<string | null>(null);
  const tk = s?.token; const push = usePushPerm(s?.email);
  const setCh = async (k: A.NotifKey, ch: keyof A.NotifChannels, v: boolean) => {
    if (!tk || !prefs.d) return;
    prefs.setD({ ...prefs.d, [k]: { ...prefs.d[k], [ch]: v } });
    A.setNotifPrefs(tk, { [k]: { [ch]: v } }).then(prefs.setD).catch(prefs.reload);
  };
  const setCons = (b: Partial<A.Consent>) => { if (!tk || !cons.d) return; cons.setD({ ...cons.d, ...b }); A.setConsent(tk, b).then(cons.setD).catch(cons.reload); };
  const themes: [typeof mode, string, string, string, string][] = [['system', 'acSystem', '#fbf7f2', '#e3dace', '#6f52ed'], ['light', 'acLight', '#ffffff', '#e3dace', '#e3dace'], ['dark', 'acDark', '#14111d', '#332d40', '#332d40']];
  const langs: [Lang, string][] = [['az', 'Azərbaycan'], ['en', 'English'], ['ru', 'Русский']];
  return (
    <Page title={tr('acSettings')}>
      <GLbl>{tr('acAppearance')}</GLbl>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
        {themes.map(([k, label, bg, l1, l2]) => { const on = mode === k; return (
          <Pressable key={k} onPress={() => setMode(k)} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={tr(label)} noScale style={{ flex: 1, alignItems: 'center' }}>
            <View style={{ width: '100%', height: 92, borderRadius: 14, backgroundColor: bg, padding: 8, gap: 5, overflow: 'hidden', borderWidth: on ? 2 : 1, borderColor: on ? t.violet : t.line }}>
              <View style={{ height: 34, borderRadius: 8, backgroundColor: k === 'dark' ? '#2a2538' : '#efe8df' }} />
              <View style={{ height: 8, borderRadius: 4, width: '70%', backgroundColor: l1 }} /><View style={{ height: 8, borderRadius: 4, width: k === 'system' ? '40%' : '50%', backgroundColor: l2 }} />
            </View>
            <Text style={{ fontFamily: font.b, fontSize: 12.5, color: on ? t.vtext : t.ink, marginTop: 6 }}>{tr(label)}</Text>
          </Pressable>); })}
      </View>
      <GLbl>{tr('acGeneral')}</GLbl>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
        {langs.map(([k, n]) => { const on = lang === k; return (
          <Pressable key={k} onPress={() => setLang(k)} accessibilityRole="radio" accessibilityState={{ selected: on }} style={{ flex: 1, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? t.ink : t.surface, borderWidth: on ? 0 : 1, borderColor: t.line }}>
            <Text style={{ fontFamily: font.b, fontSize: 14, color: on ? t.canvas : t.ink }}>{n}</Text>
          </Pressable>); })}
      </View>

      {tk ? (
        <>
          <GLbl>{tr('acNotifs')}</GLbl>
          {push.perm !== 'unavailable' && push.perm !== 'checking' ? (
            <Group>
              <Row icon="bell" label="Telefonda bildirişlər" sub={push.perm === 'granted' ? 'Rezerv və mesaj bildirişləri açıqdır. Söndürmək üçün Ayarlara keç.' : push.perm === 'settings' ? 'Telefon ayarlarında söndürülüb. Açmaq üçün toxun.' : 'Rezerv xatırlatmalarını və salon mesajlarını al.'}
                right={<Toggle on={push.perm === 'granted'} label="Telefonda bildirişlər" onChange={() => { if (push.perm === 'granted') openAppSettings(); else void push.enable(); }} />} />
            </Group>) : null}
          <Group>
            {KEYS.map(([k, lbl]) => (
              <View key={k} style={{ paddingVertical: 12, gap: 8 }}>
                <Text style={{ fontFamily: font.s, fontSize: 14.5, color: t.ink }}>{tr(lbl)}</Text>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {CH.map(([ch, cl]) => { const on = !!prefs.d?.[k]?.[ch]; return (
                    <Pressable key={ch} disabled={!prefs.d} onPress={() => setCh(k, ch, !on)} accessibilityRole="switch" accessibilityState={{ checked: on }} accessibilityLabel={`${tr(lbl)} ${tr(cl)}`} noScale
                      style={{ height: 32, paddingHorizontal: 14, borderRadius: 16, backgroundColor: on ? t.vsoft : t.fill, borderWidth: 1, borderColor: on ? t.violet : t.line, justifyContent: 'center' }}>
                      <Text style={{ fontFamily: font.b, fontSize: 12.5, color: on ? t.vtext : t.muted }}>{tr(cl)}</Text>
                    </Pressable>); })}
                </View>
              </View>))}
          </Group>
          <Group>
            <Row icon="mail" label={tr('acMarketingMail')} sub={tr('acMarketingMailS')} right={<Toggle on={!!cons.d?.allowMarketingEmails} disabled={!cons.d} label={tr('acMarketingMail')} onChange={(v) => setCons({ allowMarketingEmails: v })} />} />
            <Row icon="phone" label={tr('acMarketingSms')} right={<Toggle on={!!cons.d?.allowSmsNotifications} disabled={!cons.d} label={tr('acMarketingSms')} onChange={(v) => setCons({ allowSmsNotifications: v })} />} />
          </Group>
          <GLbl>{tr('acAccount')}</GLbl>
          <Group>
            <Row icon="lock" label={tr('acChangePw')} onPress={() => { setCur(''); setNw(''); setM(null); setSheet('pw'); }} />
            <Row icon="shield" label={tr('acPrivacy')} onPress={() => { setM(null); setSheet('privacy'); }} />
            <Row icon="out" label={tr('acSignOut')} danger onPress={() => { void signOut(); }} />
          </Group>
        </>
      ) : null}
      <GLbl>Haqqında</GLbl>
      <Group>
        <Row icon="info" label="Lisenziyalar" onPress={() => setSheet('licenses')} />
      </Group>
      <BottomSheet open={sheet === 'licenses'} onClose={() => setSheet(null)}>
        <View style={{ padding: 20, gap: 10 }}>
          <Text style={{ fontFamily: font.x, fontSize: 22, color: t.ink }}>Lisenziyalar</Text>
          <Text style={{ fontFamily: font.s, fontSize: 13, lineHeight: 18, color: t.muted }}>{'"Solar Icon Set by 480 Design (figma.com/community/file/1166831539721848736), licensed CC BY 4.0"'}</Text>
        </View>
      </BottomSheet>
      <BottomSheet open={sheet === 'pw'} onClose={() => setSheet(null)}>
        <View style={{ padding: 20, gap: 4 }}>
          <Text style={{ fontFamily: font.x, fontSize: 22, color: t.ink }}>{tr('acChangePw')}</Text>
          <Field label={tr('acCurPw')} value={cur} onChangeText={setCur} secureTextEntry />
          <Field label={tr('acNewPw')} value={nw} onChangeText={setNw} secureTextEntry />
          {m ? <Text style={{ fontFamily: font.s, fontSize: 12, color: m === 'ok' ? t.ok : '#b42318', marginTop: 6 }}>{m === 'ok' ? tr('acSaved2') : tr('error')}</Text> : null}
          <Button label={tr('acSave')} disabled={!cur || nw.length < 8} style={{ marginTop: 12 }} onPress={async () => { try { await A.changePassword(tk!, cur, nw); setM('ok'); } catch { setM('err'); } }} />
        </View>
      </BottomSheet>
      <BottomSheet open={sheet === 'privacy'} onClose={() => setSheet(null)}>
        <View style={{ padding: 20, gap: 10 }}>
          <Text style={{ fontFamily: font.x, fontSize: 22, color: t.ink }}>{tr('acPrivacy')}</Text>
          <Button label={tr('acExport')} kind="soft" onPress={async () => { try { shareText(await A.exportMyData(tk!), 'booqi-my-data.json'); } catch { setM('err'); } }} />
          <Text style={{ fontFamily: font.s, fontSize: 13, lineHeight: 18, color: t.muted }}>{tr('acEraseText')}</Text>
          <Button label={tr('acErase')} kind="outline" onPress={async () => { try { await A.eraseMyData(tk!); setM('ok'); } catch { setM('err'); } }} />
          {m ? <Text style={{ fontFamily: font.s, fontSize: 12, color: m === 'ok' ? t.ok : '#b42318' }}>{m === 'ok' ? tr('acSaved2') : tr('error')}</Text> : null}
        </View>
      </BottomSheet>
    </Page>
  );
}
