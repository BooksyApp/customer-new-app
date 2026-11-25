import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Pressable } from '@/components/Pressable';
import { Text } from '@/components/Text';
import { Icon } from '@/components/Icon';
import { Button, Ring } from '@/components/ui';
import { BottomSheet } from '@/components/BottomSheet';
import { Field, Page, SignedOut, useLoad, useSession } from '@/components/acct';
import { useTheme } from '@/theme/ThemeContext';
import { useI18n } from '@/i18n';
import { font } from '@/theme/tokens';
import * as A from '@/lib/api-account';
import { pickPhoto } from '@/lib/pick-photo';
import { clearSession } from '@/lib/session';

/** F34 Şəxsi məlumat: avatar ring 108 + camera badge, name, e-mail (read-only), phone, save, delete account. */
export default function Personal() {
  const { t } = useTheme(); const { t: tr, lang } = useI18n(); const s = useSession();
  const { d, setD } = useLoad(A.profile);
  const [first, setFirst] = useState(''); const [last, setLast] = useState(''); const [phone, setPhone] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null); const [busy, setBusy] = useState(false);
  const [del, setDel] = useState(false); const [pw, setPw] = useState(''); const [delErr, setDelErr] = useState(false);
  useEffect(() => { if (d) { setFirst(d.firstName ?? ''); setLast(d.lastName ?? ''); setPhone(d.phone ?? ''); } }, [d]);
  if (!s) return <SignedOut title={tr('acPersonal')} />;
  const tk = s.token;
  const dirty = !!d && (first !== (d.firstName ?? '') || last !== (d.lastName ?? '') || phone !== (d.phone ?? ''));
  const save = async () => {
    setBusy(true); setMsg(null);
    try { setD(await A.updateProfile(tk, { firstName: first.trim(), lastName: last.trim(), phone: phone.trim(), preferredLocale: lang })); setMsg({ ok: true, text: tr('acSaved2') }); } catch { setMsg({ ok: false, text: tr('error') }); }
    setBusy(false);
  };
  const photo = async () => {
    setMsg(null);
    const f = await pickPhoto();
    if (f === 'unsupported') { setMsg({ ok: false, text: tr('acPhotoNative') }); return; }
    if (!f) return;
    try { await A.setPhoto(tk, f); setD(await A.profile(tk)); } catch (e: any) { setMsg({ ok: false, text: `Şəkil yüklənmədi: ${e?.status === 413 ? 'şəkil çox böyükdür (5 MB-a qədər)' : e?.message || 'naməlum xəta'}` }); }
  };
  const doDelete = async () => {
    setDelErr(false);
    try { await A.deleteAccount(tk, pw); setDel(false); await clearSession(); } catch { setDelErr(true); }
  };
  return (
    <Page title={tr('acPersonal')} mesh>
      <View style={{ alignItems: 'center', marginTop: 4 }}>
        <Pressable onPress={photo} accessibilityRole="button" accessibilityLabel={tr('acPersonal')} noScale>
          <View style={{ width: 108, height: 108, alignItems: 'center', justifyContent: 'center' }}><Ring size={102} uri={d?.photoUrl} name={d?.fullName ?? s.name} /></View>
          <View style={{ position: 'absolute', right: 0, bottom: 2, width: 34, height: 34, borderRadius: 17, backgroundColor: t.violet, borderWidth: 3, borderColor: t.canvas, alignItems: 'center', justifyContent: 'center' }}><Icon name="cam" size={16} color="#fff" /></View>
        </Pressable>
        {d?.photoUrl ? <Pressable onPress={async () => { await A.removePhoto(tk).catch(() => {}); setD(await A.profile(tk)); }}><Text style={{ fontFamily: font.s, fontSize: 13, color: t.vtext, marginTop: 8 }}>{tr('acRemovePhoto')}</Text></Pressable> : null}
      </View>
      <Field label={tr('acFirst')} value={first} onChangeText={setFirst} autoComplete="given-name" textContentType="givenName" />
      <Field label={tr('acLast')} value={last} onChangeText={setLast} autoComplete="family-name" textContentType="familyName" />
      <Field label={tr('acEmailLogin')} value={d?.email ?? s.email} editable={false} />
      <Field label={tr('acPhone')} value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" placeholder="+994 50 000 00 00" />
      {msg ? <Text style={{ fontFamily: font.s, fontSize: 12, color: msg.ok ? t.ok : '#b42318', marginTop: 8, marginHorizontal: 4 }}>{msg.text}</Text> : null}
      <Button label={tr('acSave')} onPress={save} disabled={!dirty || busy} style={{ marginTop: 16, width: '100%' }} />
      <Pressable onPress={() => { setPw(''); setDelErr(false); setDel(true); }} accessibilityRole="button"><Text style={{ textAlign: 'center', fontFamily: font.b, fontSize: 14, color: '#b42318', marginTop: 18 }}>{tr('acDeleteAcc')}</Text></Pressable>
      <BottomSheet open={del} onClose={() => setDel(false)}>
        <View style={{ padding: 20, gap: 6 }}>
          <Text style={{ fontFamily: font.x, fontSize: 22, color: t.ink }}>{tr('acDeleteAcc')}</Text>
          <Text style={{ fontFamily: font.s, fontSize: 14, lineHeight: 20, color: t.muted }}>{tr('acDeleteText')}</Text>
          <Field label={tr('password')} value={pw} onChangeText={setPw} secureTextEntry error={delErr} />
          <Button label={tr('acDeleteDo')} kind="outline" onPress={doDelete} disabled={!pw} style={{ marginTop: 12 }} />
          <Button label={tr('acCancel')} kind="soft" onPress={() => setDel(false)} style={{ marginTop: 8 }} />
        </View>
      </BottomSheet>
    </Page>
  );
}
