import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, TextInput, View } from 'react-native';
import { Pressable } from '@/components/Pressable';
import { Text } from '@/components/Text';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeContext';
import { useI18n } from '@/i18n';
import { Wordmark } from './Wordmark';
import { Icon } from './Icon';
import { Button } from './ui';
import { api, ApiError } from '@/lib/api';
import { saveSession } from '@/lib/session';
import { font } from '@/theme/tokens';

function Field({ icon, value, onChange, placeholder, secure, kb }: { icon: string; value: string; onChange: (v: string) => void; placeholder: string; secure?: boolean; kb?: 'email-address' | 'default' }) {
  const { t } = useTheme(); const [show, setShow] = useState(false);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, height: 54, paddingHorizontal: 16, borderRadius: 16, backgroundColor: t.surface, borderWidth: 1, borderColor: t.line }}>
      <Icon name={icon} size={20} color={t.muted} />
      <TextInput value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={t.ink3} secureTextEntry={secure && !show} keyboardType={kb} autoCapitalize="none" autoCorrect={false}
        accessibilityLabel={placeholder} style={{ flex: 1, fontFamily: font.s, fontSize: 15, color: t.ink }} />
      {secure && <Pressable onPress={() => setShow((s) => !s)} accessibilityLabel="Show password"><Icon name="eye" size={20} color={t.muted} /></Pressable>}
    </View>
  );
}

/** `onAuthed` / `onGuest` keep the user inside a flow (booking) instead of routing away. */
export function AuthForm({ mode: initialMode, intro, onAuthed, onGuest, variant = 'page' }: { mode: 'signin' | 'signup' | 'forgot'; intro?: string; onAuthed?: () => void; onGuest?: () => void; variant?: 'page' | 'sheet' }) {
  const [mode, setMode] = useState(initialMode);
  const { t } = useTheme(); const { t: tr } = useI18n(); const ins = useSafeAreaInsets();
  const [email, setEmail] = useState(''); const [pw, setPw] = useState(''); const [name, setName] = useState('');
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState<string | null>(null); const [err, setErr] = useState<string | null>(null);
  const submit = async () => {
    setBusy(true); setErr(null); setMsg(null);
    try {
      if (mode === 'forgot') { await api.forgot(email.trim()); setMsg(tr('linkSent')); }
      else {
        const r = mode === 'signin' ? await api.login(email.trim(), pw) : await api.register(email.trim(), pw, name.trim() || undefined);
        await saveSession({ token: r.token, refresh: r.refreshToken, name: r.fullName, email: r.email });
        // Return to wherever the booking step sent us from.
        if (onAuthed) onAuthed(); else router.canGoBack() ? router.dismissAll() : router.replace('/');
      }
    } catch (e) { setErr(e instanceof ApiError && e.status === 401 ? e.message : tr('error')); } finally { setBusy(false); }
  };
  const title = mode === 'signin' ? tr('signIn') : mode === 'signup' ? tr('signUp') : tr('forgot');
  // F08: the sign-in step inside a booking, shown as the body of a bottom sheet. Signing in saves the session, which the booking step reacts to.
  if (variant === 'sheet') {
    return (
      <View style={{ gap: 12 }}>
        {intro ? <Text style={{ fontFamily: font.s, fontSize: 14.5, lineHeight: 20, color: t.muted }}>{intro}</Text> : null}
        <Field icon="mail" value={email} onChange={setEmail} placeholder={tr('email')} kb="email-address" />
        {mode === 'signup' && <Field icon="user" value={name} onChange={setName} placeholder={tr('fullName')} />}
        {mode !== 'forgot' && <Field icon="lock" value={pw} onChange={setPw} placeholder={tr('password')} secure />}
        {err && <Text accessibilityRole="alert" style={{ fontFamily: font.s, fontSize: 13, color: t.gink }}>{err}</Text>}
        <Button label={mode === 'signin' ? 'Davam et' : title} onPress={submit} disabled={busy || !email || (mode !== 'forgot' && pw.length < 6)} />
        <Button kind="outline" label={mode === 'signin' ? tr('signUp') : tr('signIn')} onPress={() => setMode(mode === 'signin' ? 'signup' : 'signin')} />
      </View>
    );
  }
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: t.canvas }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingTop: ins.top + 32, paddingBottom: ins.bottom + 24, gap: 14 }}>
        <Wordmark height={30} color={t.dark ? '#f5f2fa' : undefined} />
        <Text style={{ fontFamily: font.x, fontSize: 28, letterSpacing: -0.8, color: t.ink, marginTop: 20 }}>{title}</Text>
        {intro ? <Text style={{ fontFamily: font.s, fontSize: 14.5, lineHeight: 20, color: t.muted }}>{intro}</Text> : null}
        {mode === 'signup' && <Field icon="user" value={name} onChange={setName} placeholder={tr('fullName')} />}
        <Field icon="mail" value={email} onChange={setEmail} placeholder={tr('email')} kb="email-address" />
        {mode !== 'forgot' && <Field icon="lock" value={pw} onChange={setPw} placeholder={tr('password')} secure />}
        {err && <Text accessibilityRole="alert" style={{ fontFamily: font.s, fontSize: 13, color: t.gink }}>{err}</Text>}
        {msg && <Text style={{ fontFamily: font.s, fontSize: 13, color: t.ok }}>{msg}</Text>}
        <Button label={mode === 'forgot' ? tr('sendLink') : title} onPress={submit} disabled={busy || !email || (mode !== 'forgot' && pw.length < 6)} />
        {mode === 'signin' && <Text onPress={() => router.push('/auth/forgot')} style={{ fontFamily: font.s, fontSize: 14, color: t.vtext, textAlign: 'center' }}>{tr('forgot')}</Text>}
        {mode !== 'forgot' && <Text onPress={() => (onAuthed ? setMode(mode === 'signin' ? 'signup' : 'signin') : router.replace(mode === 'signin' ? '/auth/signup' : '/auth'))} style={{ fontFamily: font.s, fontSize: 14, color: t.muted, textAlign: 'center' }}>
          {mode === 'signin' ? tr('noAccount') : tr('haveAccount')} <Text style={{ color: t.vtext, fontFamily: font.b }}>{mode === 'signin' ? tr('signUp') : tr('signIn')}</Text></Text>}
        <Text onPress={() => (onGuest ? onGuest() : router.dismissAll())} style={{ fontFamily: font.s, fontSize: 14, color: t.muted, textAlign: 'center', marginTop: 8 }}>{tr('continueGuest')}</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
