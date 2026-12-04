import React, { useState } from 'react';
import { Linking, Platform, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import Constants from 'expo-constants';
import { Pressable } from '@/components/Pressable';
import { Text } from '@/components/Text';
import { Icon } from '@/components/Icon';
import { Button, Ring } from '@/components/ui';
import { BottomSheet } from '@/components/BottomSheet';
import { Field, GLbl, Group, Page, Row, Toggle, useLoad, useSession } from '@/components/acct';
import { useTheme } from '@/theme/ThemeContext';
import { useI18n, type Lang } from '@/i18n';
import { font } from '@/theme/tokens';
import * as A from '@/lib/api-account';
import { signOut, usePushPerm } from '@/lib/push';
import { openAppSettings } from '@/lib/permissions';
import { shareText } from '@/lib/share';

const SITE = 'https://getbooqi.tech';
/** key, title, one-line explanation, tile icon. */
type NK = [A.NotifKey, string, string, string];
const GROUPS: [string, NK[]][] = [
  ['stGrpBookings', [['BOOKING_REMINDER', 'acNBookingReminder', 'stNBookingReminderS', 'clock'], ['BOOKING_CHANGE', 'acNBookingChange', 'stNBookingChangeS', 'cal']]],
  ['stGrpMessages', [['MESSAGES', 'acNMessages', 'stNMessagesS', 'chat'], ['SUPPORT_REPLY', 'acNSupport', 'stNSupportS', 'help']]],
  ['stGrpNews', [['SALON_NEWS', 'acNSalonNews', 'stNSalonNewsS', 'store'], ['LOOKS_STORIES', 'acNLooks', 'stNLooksS', 'img']]],
];
const CH: [keyof A.NotifChannels, string, string][] = [['email', 'acChEmail', 'mail'], ['sms', 'acChSms', 'phone']];
const open = (path: string) => { Linking.openURL(`${SITE}${path}`).catch(() => {}); };

/** Mini screen drawn inside a theme preview card. */
function Mini({ bg, card, l1, l2, flex }: { bg: string; card: string; l1: string; l2: string; flex?: boolean }) {
  return (
    <View style={{ flex: flex ? 1 : undefined, width: flex ? undefined : '100%', height: '100%', backgroundColor: bg, padding: 8, gap: 5 }}>
      <View style={{ height: 34, borderRadius: 8, backgroundColor: card }} />
      <View style={{ height: 8, borderRadius: 4, width: '70%', backgroundColor: l1 }} /><View style={{ height: 8, borderRadius: 4, width: '45%', backgroundColor: l2 }} />
    </View>
  );
}

/** iOS-style grouped card: 16px side padding, hairline dividers, 12px gaps inside rows. */
function NCard({ children }: { children: React.ReactNode }) {
  const { t } = useTheme();
  return <View style={{ backgroundColor: t.surface, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, borderColor: t.line, marginTop: 8, overflow: 'hidden' }}>{children}</View>;
}
/** Tinted icon tile, title + one-line muted explanation, one control on the right, optional compact chips below the text. */
function NRow({ icon, title, sub, right, extra, last }: { icon: string; title: string; sub?: string; right: React.ReactNode; extra?: React.ReactNode; last?: boolean }) {
  const { t } = useTheme();
  return (
    <View style={{ paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: last ? 0 : StyleSheet.hairlineWidth, borderBottomColor: t.line }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: t.vsoft, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={20} color={t.vtext} /></View>
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: font.s, fontSize: 15, color: t.ink }}>{title}</Text>
          {sub ? <Text style={{ fontFamily: font.m, fontSize: 12.5, lineHeight: 17, color: t.muted, marginTop: 2 }}>{sub}</Text> : null}
        </View>
        {right}
      </View>
      {extra ? <View style={{ flexDirection: 'row', gap: 8, marginTop: 10, marginLeft: 48 }}>{extra}</View> : null}
    </View>
  );
}

/** Ayarlar: account, notifications (per type and channel + phone push), appearance and language, privacy and legal, help, sign out, delete account, version. Signed out: appearance, language, legal, help. */
export default function Settings() {
  const { t, mode, setMode } = useTheme(); const { t: tr, lang, setLang } = useI18n(); const s = useSession(); const feat = A.useFeatures();
  const prefs = useLoad(A.notifPrefs); const cons = useLoad(A.consent); const prof = useLoad(A.profile); const ctx = useLoad(A.contexts);
  const [sheet, setSheet] = useState<null | 'pw' | 'privacy' | 'licenses' | 'out' | 'del'>(null);
  const [cur, setCur] = useState(''); const [nw, setNw] = useState(''); const [m, setM] = useState<string | null>(null);
  const [pw, setPw] = useState(''); const [delErr, setDelErr] = useState(false); const [saveErr, setSaveErr] = useState(false);
  const tk = s?.token; const push = usePushPerm(s?.email);
  const red = t.dark ? '#ff8a80' : '#b42318';
  const fail = (reload: () => void) => () => { setSaveErr(true); reload(); };
  const setCh = (k: A.NotifKey, ch: keyof A.NotifChannels, v: boolean) => {
    if (!tk || !prefs.d) return;
    const prev = prefs.d; setSaveErr(false);
    prefs.setD({ ...prev, [k]: { ...prev[k], [ch]: v } });
    A.setNotifPrefs(tk, { [k]: { [ch]: v } }).then(prefs.setD).catch(() => { setSaveErr(true); prefs.setD(prev); });
  };
  const setCons = (b: Partial<A.Consent>) => { if (!tk || !cons.d) return; setSaveErr(false); cons.setD({ ...cons.d, ...b }); A.setConsent(tk, b).then(cons.setD).catch(fail(cons.reload)); };
  const doDelete = async () => { setDelErr(false); try { await A.deleteAccount(tk!, pw); setSheet(null); await signOut(); } catch { setDelErr(true); } };
  const cx = ctx.d; const salonNames = cx ? cx.salons.map((x) => x.name).filter(Boolean).join(', ') : '';
  const bizShow = !!cx && (cx.salons.length > 0 || cx.pendingInvites.length > 0 || cx.canOpenSalon);
  const bizSub = cx && cx.salons.length > 0 ? (salonNames || tr('acBizAdd')) : cx && cx.pendingInvites.length > 0 ? tr('acBizInvited') : tr('acBizAdd');
  const openBiz = () => { const u = feat?.appStoreUrls; const url = (Platform.OS === 'ios' ? u?.ios : u?.androidOptin || u?.android) || 'https://business.getbooqi.tech'; Linking.openURL(url).catch(() => {}); };
  const themes: [typeof mode, string][] = [['system', 'acSystem'], ['light', 'acLight'], ['dark', 'acDark']];
  const langs: [Lang, string][] = [['az', 'Azərbaycan'], ['en', 'English'], ['ru', 'Русский']];
  const L = { bg: '#fbf7f2', card: '#efe8df', l1: '#e3dace', l2: '#6f52ed' }; const D = { bg: '#14111d', card: '#2a2538', l1: '#332d40', l2: '#6f52ed' };
  const name = prof.d?.fullName || s?.name || ''; const email = prof.d?.email || s?.email || '';
  const pushSub = push.perm === 'granted' ? tr('stPushOn') : push.perm === 'settings' ? tr('stPushBlocked') : tr('stPushAsk');
  const version = Constants.expoConfig?.version ?? '';
  const sheetTitle = { fontFamily: font.x, fontSize: 22, color: t.ink } as const;
  const note = (txt: string) => <Text style={{ fontFamily: font.s, fontSize: 12.5, lineHeight: 17, color: t.muted, marginTop: 8, marginHorizontal: 4 }}>{txt}</Text>;
  return (
    <Page title={tr('acSettings')}>
      {tk ? (
        <>
          <GLbl>{tr('acAccount')}</GLbl>
          <Group>
            <Pressable onPress={() => router.push('/account/personal' as any)} accessibilityRole="button" accessibilityLabel={tr('acPersonal')} noScale>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 72, paddingVertical: 10 }}>
                <Ring size={48} uri={prof.d?.photoUrl} name={name} flat />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: font.b, fontSize: 15.5, color: t.ink }} numberOfLines={1}>{name || tr('acPersonal')}</Text>
                  <Text style={{ fontFamily: font.m, fontSize: 12.5, color: t.muted, marginTop: 1 }} numberOfLines={1}>{email}</Text>
                </View>
                <Icon name="chev" size={16} color={t.ink3} />
              </View>
            </Pressable>
            <Row icon="lock" label={tr('acChangePw')} onPress={() => { setCur(''); setNw(''); setM(null); setSheet('pw'); }} />
          </Group>
          {bizShow ? <Group style={{ marginTop: 12 }}><Row icon="store" label={tr('acBiz')} sub={bizSub} onPress={openBiz} /></Group> : null}

          <GLbl>{tr('acNotifs')}</GLbl>
          {saveErr ? <Text accessibilityRole="alert" style={{ fontFamily: font.s, fontSize: 12.5, color: red, marginTop: 8, marginHorizontal: 4 }}>{tr('stSaveFail')}</Text> : null}
          {push.perm !== 'unavailable' && push.perm !== 'checking' ? (
            <NCard>
              <NRow icon="bell" title={tr('stPushRow')} sub={pushSub} last
                right={<Toggle on={push.perm === 'granted'} label={tr('stPushRow')} onChange={() => { if (push.perm === 'granted') openAppSettings(); else void push.enable(); }} />} />
            </NCard>) : null}
          {GROUPS.map(([g, keys]) => (
            <View key={g}>
              <Text style={{ fontFamily: font.b, fontSize: 12.5, letterSpacing: 0.3, color: t.muted, marginTop: 20, marginLeft: 4 }}>{tr(g).toUpperCase()}</Text>
              <NCard>
                {keys.map(([k, lbl, sub, ic], i) => (
                  <NRow key={k} icon={ic} title={tr(lbl)} sub={tr(sub)} last={i === keys.length - 1}
                    right={<Toggle on={!!prefs.d?.[k]?.push} disabled={!prefs.d} label={tr(lbl)} onChange={(v) => setCh(k, 'push', v)} />}
                    extra={CH.map(([ch, cl, ci]) => { const on = !!prefs.d?.[k]?.[ch]; return (
                      <Pressable key={ch} disabled={!prefs.d} onPress={() => setCh(k, ch, !on)} accessibilityRole="switch" accessibilityState={{ checked: on }} accessibilityLabel={`${tr(lbl)} ${tr(cl)}`} noScale
                        style={{ height: 28, paddingHorizontal: 10, borderRadius: 14, flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: on ? t.vsoft : t.fill, borderWidth: 1, borderColor: on ? t.violet : t.line, opacity: prefs.d ? 1 : 0.5 }}>
                        <Icon name={ci} size={13} color={on ? t.vtext : t.muted} />
                        <Text style={{ fontFamily: font.b, fontSize: 12, color: on ? t.vtext : t.muted }}>{tr(cl)}</Text>
                      </Pressable>); })} />
                ))}
              </NCard>
            </View>))}
          {note(tr('stNotifHint'))}
          <Text style={{ fontFamily: font.b, fontSize: 12.5, letterSpacing: 0.3, color: t.muted, marginTop: 20, marginLeft: 4 }}>{tr('stOffers').toUpperCase()}</Text>
          <NCard>
            <NRow icon="mail" title={tr('acMarketingMail')} sub={tr('acMarketingMailS')} right={<Toggle on={!!cons.d?.allowMarketingEmails} disabled={!cons.d} label={tr('acMarketingMail')} onChange={(v) => setCons({ allowMarketingEmails: v })} />} />
            <NRow icon="phone" title={tr('acMarketingSms')} last right={<Toggle on={!!cons.d?.allowSmsNotifications} disabled={!cons.d} label={tr('acMarketingSms')} onChange={(v) => setCons({ allowSmsNotifications: v })} />} />
          </NCard>
        </>
      ) : null}

      <GLbl>{tr('stLangTheme')}</GLbl>
      {feat?.flag('dark_mode') ? (
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }} accessibilityRole="radiogroup">
        {themes.map(([k, label]) => { const on = mode === k; return (
          <Pressable key={k} onPress={() => setMode(k)} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={tr(label)} noScale style={{ flex: 1, alignItems: 'center' }}>
            <View style={{ width: '100%', height: 92, borderRadius: 14, overflow: 'hidden', flexDirection: 'row', borderWidth: on ? 2 : 1, borderColor: on ? t.violet : t.line }}>
              {k === 'system' ? <><Mini flex {...L} /><Mini flex {...D} /></> : <Mini {...(k === 'dark' ? D : { ...L, bg: '#ffffff' })} />}
            </View>
            <Text style={{ fontFamily: font.b, fontSize: 12.5, color: on ? t.vtext : t.ink, marginTop: 6 }}>{tr(label)}</Text>
          </Pressable>); })}
      </View>
      ) : null}
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }} accessibilityRole="radiogroup">
        {langs.map(([k, n]) => { const on = lang === k; return (
          <Pressable key={k} onPress={() => setLang(k)} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={n} style={{ flex: 1, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? t.ink : t.surface, borderWidth: on ? 0 : 1, borderColor: t.line }}>
            <Text style={{ fontFamily: font.b, fontSize: 14, color: on ? t.canvas : t.ink }}>{n}</Text>
          </Pressable>); })}
      </View>

      <GLbl>{tr('stLegal')}</GLbl>
      <Group>
        {tk ? <Row icon="shield" label={tr('acPrivacy')} onPress={() => { setM(null); setSheet('privacy'); }} /> : null}
        {tk ? <Row icon="lock" label={tr('stBlocked')} sub={tr('stBlockedSub')} onPress={() => router.push('/account/blocked' as any)} /> : null}
        <Row icon="paper" label={tr('stTerms')} onPress={() => open('/legal/terms')} />
        <Row icon="eye" label={tr('stPolicy')} onPress={() => open('/legal/privacy')} />
        <Row icon="info" label={tr('stLicenses')} onPress={() => setSheet('licenses')} />
      </Group>

      <GLbl>{tr('stHelp')}</GLbl>
      <Group>
        <Row icon="help" label={tr('stFaq')} onPress={() => open('/help')} />
        <Row icon="chat" label={tr('stContact')} onPress={() => router.push('/account/support' as any)} />
      </Group>

      {tk ? (
        <>
          <Group style={{ marginTop: 28 }}>
            <Row icon="out" label={tr('acSignOut')} danger onPress={() => setSheet('out')} />
          </Group>
          <Group style={{ marginTop: 12 }}>
            <Row icon="trash" label={tr('acDeleteAcc')} danger onPress={() => { setPw(''); setDelErr(false); setSheet('del'); }} />
          </Group>
        </>
      ) : null}
      {version ? <Text style={{ fontFamily: font.m, fontSize: 12, color: t.ink3, textAlign: 'center', marginTop: 24 }}>{`${tr('stVersion')} ${version}`}</Text> : null}

      <BottomSheet open={sheet === 'licenses'} onClose={() => setSheet(null)}>
        <View style={{ padding: 20, gap: 10 }}>
          <Text style={sheetTitle}>{tr('stLicenses')}</Text>
          <Text style={{ fontFamily: font.s, fontSize: 13, lineHeight: 18, color: t.muted }}>{'"Solar Icon Set by 480 Design (figma.com/community/file/1166831539721848736), licensed CC BY 4.0"'}</Text>
        </View>
      </BottomSheet>
      <BottomSheet open={sheet === 'out'} onClose={() => setSheet(null)}>
        <View style={{ padding: 20, gap: 6 }}>
          <Text style={sheetTitle}>{tr('stSignOutQ')}</Text>
          <Text style={{ fontFamily: font.s, fontSize: 14, lineHeight: 20, color: t.muted }}>{tr('stSignOutS')}</Text>
          <Button label={tr('acSignOut')} onPress={() => { setSheet(null); void signOut(); }} style={{ marginTop: 12 }} />
          <Button label={tr('acCancel')} kind="soft" onPress={() => setSheet(null)} style={{ marginTop: 8 }} />
        </View>
      </BottomSheet>
      <BottomSheet open={sheet === 'del'} onClose={() => setSheet(null)}>
        <View style={{ padding: 20, gap: 6 }}>
          <Text style={sheetTitle}>{tr('acDeleteAcc')}</Text>
          <Text style={{ fontFamily: font.s, fontSize: 14, lineHeight: 20, color: t.muted }}>{tr('acDeleteText')}{cx && cx.salons.length > 0 ? ` ${tr('acDeleteBiz')}` : ''}</Text>
          <Field label={tr('password')} value={pw} onChangeText={setPw} secureTextEntry error={delErr} />
          <Button label={tr('acDeleteDo')} kind="outline" onPress={doDelete} disabled={!pw} style={{ marginTop: 12 }} />
          <Button label={tr('acCancel')} kind="soft" onPress={() => setSheet(null)} style={{ marginTop: 8 }} />
        </View>
      </BottomSheet>
      <BottomSheet open={sheet === 'pw'} onClose={() => setSheet(null)}>
        <View style={{ padding: 20, gap: 4 }}>
          <Text style={sheetTitle}>{tr('acChangePw')}</Text>
          <Field label={tr('acCurPw')} value={cur} onChangeText={setCur} secureTextEntry />
          <Field label={tr('acNewPw')} value={nw} onChangeText={setNw} secureTextEntry />
          {m ? <Text style={{ fontFamily: font.s, fontSize: 12, color: m === 'ok' ? t.ok : '#b42318', marginTop: 6 }}>{m === 'ok' ? tr('acSaved2') : tr('error')}</Text> : null}
          <Button label={tr('acSave')} disabled={!cur || nw.length < 8} style={{ marginTop: 12 }} onPress={async () => { try { await A.changePassword(tk!, cur, nw); setM('ok'); } catch { setM('err'); } }} />
        </View>
      </BottomSheet>
      <BottomSheet open={sheet === 'privacy'} onClose={() => setSheet(null)}>
        <View style={{ padding: 20, gap: 10 }}>
          <Text style={sheetTitle}>{tr('acPrivacy')}</Text>
          <Button label={tr('acExport')} kind="soft" onPress={async () => { try { shareText(await A.exportMyData(tk!), 'booqi-my-data.json'); } catch { setM('err'); } }} />
          <Text style={{ fontFamily: font.s, fontSize: 13, lineHeight: 18, color: t.muted }}>{tr('acEraseText')}</Text>
          <Button label={tr('acErase')} kind="outline" onPress={async () => { try { await A.eraseMyData(tk!); setM('ok'); } catch { setM('err'); } }} />
          {m ? <Text style={{ fontFamily: font.s, fontSize: 12, color: m === 'ok' ? t.ok : '#b42318' }}>{m === 'ok' ? tr('acSaved2') : tr('error')}</Text> : null}
        </View>
      </BottomSheet>
    </Page>
  );
}
