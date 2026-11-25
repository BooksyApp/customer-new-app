import React, { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Linking, Platform, ScrollView, TextInput, View } from 'react-native';
import { Pressable } from '@/components/Pressable';
import { Text } from '@/components/Text';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeContext';
import { useI18n, type Lang } from '@/i18n';
import { Wordmark } from './Wordmark';
import { Icon } from './Icon';
import { Button } from './ui';
import { api, ApiError } from '@/lib/api';
import { saveSession } from '@/lib/session';
import { clearRef, getRef } from '@/lib/referral';
import { font } from '@/theme/tokens';

const WEB = 'https://getbooqi.tech';
const DIALS = ['+994', '+48', '+90', '+7', '+44'];
type L3 = Record<Lang, string>;
/** Copy for the sign-up form. Rules mirror the backend: password 8-128, email required, phone max 40, names max 100, consent sent with source app_signup. */
const S: Record<string, L3> = {
  first: { az: 'Ad', en: 'First name', ru: 'Имя' },
  last: { az: 'Soyad', en: 'Last name', ru: 'Фамилия' },
  phone: { az: 'Telefon (istəyə görə)', en: 'Phone (optional)', ru: 'Телефон (необязательно)' },
  pwHint: { az: 'Ən azı 8 simvol', en: 'At least 8 characters', ru: 'Не менее 8 символов' },
  eEmpty: { az: 'E-poçtu yazın.', en: 'Enter your email.', ru: 'Введите почту.' },
  eBad: { az: 'E-poçt düzgün deyil, məsələn ad@mail.com', en: 'That email does not look right, e.g. name@mail.com', ru: 'Почта указана неверно, например name@mail.com' },
  pShort: { az: 'Şifrə ən azı 8 simvol olmalıdır.', en: 'Password must be at least 8 characters.', ru: 'Пароль должен быть не короче 8 символов.' },
  pLong: { az: 'Şifrə 128 simvoldan uzun ola bilməz.', en: 'Password can be at most 128 characters.', ru: 'Пароль не длиннее 128 символов.' },
  phBad: { az: 'Telefon nömrəsi düzgün deyil.', en: 'That phone number does not look right.', ru: 'Номер телефона указан неверно.' },
  nLong: { az: 'Çox uzundur (maks. 100 simvol).', en: 'Too long (max 100 characters).', ru: 'Слишком длинно (макс. 100 символов).' },
  terms: { az: 'Şərtlər', en: 'Terms', ru: 'Условия' },
  privacy: { az: 'Məxfilik', en: 'Privacy', ru: 'Конфиденциальность' },
  agree1: { az: 'Qəbul edirəm: ', en: 'I accept the ', ru: 'Принимаю ' },
  agree2: { az: ' və ', en: ' and ', ru: ' и ' },
  cErr: { az: 'Davam etmək üçün razılıq lazımdır.', en: 'Please accept to continue.', ru: 'Для продолжения нужно согласие.' },
  mkt: { az: 'Təkliflər və yeniliklər göndərin (istəyə görə)', en: 'Send me offers and news (optional)', ru: 'Присылайте предложения и новости (необязательно)' },
  taken: { az: 'Bu e-poçtla qeydiyyat alınmadı. Hesabınız varsa daxil olun.', en: 'We could not sign you up with this email. If you already have an account, sign in.', ru: 'Не удалось зарегистрироваться с этой почтой. Если аккаунт уже есть, войдите.' },
  net: { az: 'Bağlantı alınmadı. İnternetinizi yoxlayıb yenidən cəhd edin.', en: 'No connection. Check your internet and try again.', ru: 'Нет соединения. Проверьте интернет и повторите.' },
  retry: { az: 'Yenidən cəhd et', en: 'Try again', ru: 'Повторить' },
  refLbl: { az: 'Tövsiyə kodu (istəyə görə)', en: 'Referral code (optional)', ru: 'Реферальный код (необязательно)' },
  badLogin: { az: 'E-poçt/telefon və ya parol səhvdir', en: 'Email/phone or password is wrong', ru: 'Почта/телефон или пароль неверны' },
  tooMany: { az: 'Çox cəhd oldu, bir az sonra yenidən cəhd edin', en: 'Too many attempts, try again in a moment', ru: 'Слишком много попыток, повторите позже' },
  loginFail: { az: 'Giriş alınmadı. Tətbiqi yeniləyin və ya bir az sonra yenidən cəhd edin.', en: 'Sign-in failed. Update the app or try again later.', ru: 'Не удалось войти. Обновите приложение или повторите позже.' },
  create: { az: 'Hesab yarat', en: 'Create account', ru: 'Создать аккаунт' },
  intro: { az: 'Rezerv etmək üçün hesab lazımdır. Salonlara qonaq kimi baxa bilərsiniz.', en: 'You need an account to book. You can browse salons as a guest.', ru: 'Для записи нужен аккаунт. Салоны можно смотреть и без него.' },
  s1: { az: 'Zəif', en: 'Weak', ru: 'Слабый' }, s2: { az: 'Orta', en: 'Okay', ru: 'Средний' }, s3: { az: 'Güclü', en: 'Strong', ru: 'Надёжный' },
  showPw: { az: 'Şifrəni göstər', en: 'Show password', ru: 'Показать пароль' }, hidePw: { az: 'Şifrəni gizlət', en: 'Hide password', ru: 'Скрыть пароль' },
};
const ph = (l: Lang, k: string) => S[k]?.[l] ?? k;

const strength = (p: string) => (p.length < 8 ? 0 : (p.length >= 12 ? 1 : 0) + (/[A-Z]/.test(p) && /[a-z]/.test(p) ? 1 : 0) + (/\d/.test(p) ? 1 : 0) + (/[^A-Za-z0-9]/.test(p) ? 1 : 0) >= 3 ? 3 : p.length >= 10 || (/\d/.test(p) && /[a-zA-Z]/.test(p)) ? 2 : 1);
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const safeNext = (n?: string) => (n && n.startsWith('/') && !n.startsWith('//') && !/[\\\u0000-\u001f]/.test(n) ? n : null);

type FieldProps = { icon: string; value: string; onChange: (v: string) => void; placeholder: string; secure?: boolean; error?: string | null; onBlur?: () => void; inputRef?: React.RefObject<TextInput | null>; onNext?: () => void; last?: boolean; left?: React.ReactNode; flex?: number; show?: boolean; onToggle?: () => void; eyeLabels?: [string, string]; props?: Partial<React.ComponentProps<typeof TextInput>> };
function Field({ icon, value, onChange, placeholder, secure, error, onBlur, inputRef, onNext, last, left, flex, show, onToggle, eyeLabels, props }: FieldProps) {
  const { t } = useTheme();
  return (
    <View style={{ gap: 6, flex }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, height: 54, paddingHorizontal: 16, borderRadius: 16, backgroundColor: t.surface, borderWidth: error ? 1.5 : 1, borderColor: error ? t.gink : t.line }}>
        <Icon name={icon} size={20} color={t.muted} />
        {left}
        <TextInput ref={inputRef as any} value={value} onChangeText={onChange} onBlur={onBlur} placeholder={placeholder} placeholderTextColor={t.ink3} secureTextEntry={secure && !show}
          autoCorrect={false} returnKeyType={last ? 'done' : 'next'} onSubmitEditing={onNext} blurOnSubmit={last} accessibilityLabel={placeholder}
          style={[{ flex: 1, fontFamily: font.s, fontSize: 15, color: t.ink, minWidth: 0 }, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null]} {...props} />
        {secure && onToggle && <Pressable onPress={onToggle} hitSlop={10} accessibilityLabel={show ? eyeLabels?.[1] : eyeLabels?.[0]}><Icon name={show ? 'eyeoff' : 'eye'} size={20} color={t.muted} /></Pressable>}
      </View>
      {error ? <Text accessibilityRole="alert" style={{ fontFamily: font.s, fontSize: 12.5, lineHeight: 17, color: t.gink, paddingHorizontal: 4 }}>{error}</Text> : null}
    </View>
  );
}

function Check({ on, onPress, children, error }: { on: boolean; onPress: () => void; children: React.ReactNode; error?: string | null }) {
  const { t } = useTheme();
  return (
    <View style={{ gap: 4 }}>
      <Pressable onPress={onPress} accessibilityRole="checkbox" accessibilityState={{ checked: on }} style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
        <View style={{ width: 22, height: 22, borderRadius: 7, marginTop: 1, borderWidth: 1.5, borderColor: error ? t.gink : on ? t.violet : t.line, backgroundColor: on ? t.violet : t.surface, alignItems: 'center', justifyContent: 'center' }}>
          {on && <Icon name="check" size={14} color="#fff" />}
        </View>
        <View style={{ flex: 1 }}>{children}</View>
      </Pressable>
      {error ? <Text accessibilityRole="alert" style={{ fontFamily: font.s, fontSize: 12.5, color: t.gink, paddingLeft: 32 }}>{error}</Text> : null}
    </View>
  );
}

/** `onAuthed` / `onGuest` keep the user inside a flow (booking) instead of routing away. Without them it returns to `?next=` (same-app paths only), else back. */
export function AuthForm({ mode: initialMode, intro, onAuthed, onGuest, variant = 'page' }: { mode: 'signin' | 'signup' | 'forgot'; intro?: string; onAuthed?: () => void; onGuest?: () => void; variant?: 'page' | 'sheet' }) {
  const [mode, setMode] = useState(initialMode);
  const { t } = useTheme(); const { t: tr, lang } = useI18n(); const ins = useSafeAreaInsets(); const sp = useLocalSearchParams<{ next?: string }>();
  const s = (k: string) => ph(lang, k);
  const [v, setV] = useState({ first: '', last: '', email: '', pw: '', phone: '', ref: '' });
  useEffect(() => { getRef().then((c) => { if (c) setV((p) => (p.ref ? p : { ...p, ref: c })); }); }, []);
  const [dial, setDial] = useState('+994'); const [dials, setDials] = useState(false);
  const [terms, setTerms] = useState(false); const [mkt, setMkt] = useState(false);
  const [show, setShow] = useState(false);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [srv, setSrv] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState<string | null>(null); const [banner, setBanner] = useState<{ text: string; retry?: boolean } | null>(null);
  const lastR = useRef<TextInput>(null); const emailR = useRef<TextInput>(null); const phoneR = useRef<TextInput>(null); const pwR = useRef<TextInput>(null);
  const set = (k: keyof typeof v) => (x: string) => { setV((p) => ({ ...p, [k]: x })); setSrv((p) => (p[k] ? { ...p, [k]: '' } : p)); };
  const blur = (k: string) => () => setTouched((p) => ({ ...p, [k]: true }));
  const signup = mode === 'signup';
  const digits = v.phone.replace(/\D/g, '').replace(/^0+/, '');
  // Client rules mirror RegisterRequest/AuthService: email required+valid, password 8-128, names <=100, phone <=40 (we need 6-12 digits to be a plausible number), consent required in the app.
  const errs: Record<string, string> = {};
  if (!v.email.trim()) errs.email = s('eEmpty'); else if (!EMAIL.test(v.email.trim())) errs.email = s('eBad');
  if (mode !== 'forgot') { if (signup ? v.pw.length < 8 : !v.pw) errs.pw = s('pShort'); else if (v.pw.length > 128) errs.pw = s('pLong'); }
  if (signup) {
    if (v.first.length > 100) errs.first = s('nLong'); if (v.last.length > 100) errs.last = s('nLong');
    if (v.phone.trim() && (digits.length < 6 || digits.length > 12)) errs.phone = s('phBad');
    if (!terms) errs.terms = s('cErr');
  }
  const show_ = (k: string) => ((touched[k] || touched._all) ? srv[k] || errs[k] || null : srv[k] || null);

  const done = () => {
    if (onAuthed) return onAuthed();
    const n = safeNext(sp.next);
    if (n) router.replace(n as any); else if (router.canGoBack()) router.dismissAll(); else router.replace('/');
  };
  const submit = async () => {
    if (busy) return;
    setTouched({ _all: true, email: true, pw: true, phone: true, first: true, last: true, terms: true }); setBanner(null); setMsg(null);
    if (Object.keys(errs).length) { if (errs.first || errs.last) lastR.current?.focus(); else if (errs.email) emailR.current?.focus(); else if (errs.phone) phoneR.current?.focus(); else if (errs.pw) pwR.current?.focus(); return; }
    setBusy(true); setSrv({});
    try {
      if (mode === 'forgot') { await api.forgot(v.email.trim()); setMsg(tr('linkSent')); }
      else {
        const r = mode === 'signin' ? await api.login(v.email.trim(), v.pw)
          : await api.register({ email: v.email.trim(), password: v.pw, firstName: v.first.trim() || undefined, lastName: v.last.trim() || undefined, phone: digits ? `${dial}${digits}` : undefined, marketingOptIn: mkt, referralCode: v.ref.trim() || undefined });
        if (signup) clearRef();
        await saveSession({ token: r.token, refresh: r.refreshToken, name: r.fullName, email: r.email });
        done();
      }
    } catch (e) {
      if (mode === 'signin') setBanner(!(e instanceof ApiError) || e.status === 0 ? { text: s('net'), retry: true } : e.status === 401 ? { text: s('badLogin') } : e.status === 429 ? { text: s('tooMany') } : { text: s('loginFail') });
      else if (!(e instanceof ApiError) || e.status === 0 || e.status >= 500) setBanner({ text: s('net'), retry: true });
      else if (e.status === 409) setSrv({ email: s('taken') });
      else if (e.status === 400) {
        const m = e.message.toLowerCase();
        const k = m.includes('password') ? 'pw' : m.includes('phone') ? 'phone' : m.includes('first name') ? 'first' : m.includes('last name') ? 'last' : m.includes('email') ? 'email' : null;
        if (k) setSrv({ [k]: k === 'pw' ? s('pShort') : k === 'phone' ? s('phBad') : k === 'email' ? s('eBad') : s('nLong') }); else setBanner({ text: tr('error') });
      } else setBanner({ text: e.status === 429 ? tr('error') : e.message || tr('error') });
    } finally { setBusy(false); }
  };

  const title = mode === 'signin' ? tr('signIn') : signup ? tr('signUp') : tr('forgot');
  const cta = mode === 'forgot' ? tr('sendLink') : signup ? s('create') : tr('signIn');
  const sc = strength(v.pw); const scCol = sc >= 3 ? t.ok : sc === 2 ? t.star : t.gink;
  const link = (path: string, label: string) => <Text onPress={() => Linking.openURL(`${WEB}${path}`).catch(() => {})} accessibilityRole="link" style={{ color: t.vtext, fontFamily: font.b, textDecorationLine: 'underline' }}>{label}</Text>;

  const body = (
    <View style={{ gap: 14 }}>
      {signup && (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Field flex={1} icon="user" value={v.first} onChange={set('first')} placeholder={s('first')} error={show_('first')} onBlur={blur('first')} onNext={() => lastR.current?.focus()} props={{ autoComplete: 'given-name', textContentType: 'givenName', autoCapitalize: 'words' }} />
          <Field flex={1} icon="user" value={v.last} onChange={set('last')} placeholder={s('last')} error={show_('last')} onBlur={blur('last')} inputRef={lastR} onNext={() => emailR.current?.focus()} props={{ autoComplete: 'family-name', textContentType: 'familyName', autoCapitalize: 'words' }} />
        </View>
      )}
      <Field icon="mail" value={v.email} onChange={set('email')} placeholder={tr('email')} error={show_('email')} onBlur={blur('email')} inputRef={emailR} last={mode === 'forgot'} onNext={() => (mode === 'forgot' ? submit() : signup ? phoneR.current?.focus() : pwR.current?.focus())}
        props={{ keyboardType: 'email-address', autoCapitalize: 'none', autoComplete: 'email', textContentType: 'emailAddress', inputMode: 'email' }} />
      {signup && (
        <View style={{ gap: 8 }}>
          <Field icon="phone" value={v.phone} onChange={set('phone')} placeholder={s('phone')} error={show_('phone')} onBlur={blur('phone')} inputRef={phoneR} onNext={() => pwR.current?.focus()}
            left={<Pressable onPress={() => setDials((d) => !d)} hitSlop={8} accessibilityLabel={`${dial}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 2, paddingRight: 8, borderRightWidth: 1, borderRightColor: t.line }}><Text style={{ fontFamily: font.b, fontSize: 15, color: t.ink }}>{dial}</Text></Pressable>}
            props={{ keyboardType: 'phone-pad', autoComplete: 'tel', textContentType: 'telephoneNumber', inputMode: 'tel', maxLength: 16 }} />
          {dials && <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>{DIALS.map((d) => (
            <Pressable key={d} onPress={() => { setDial(d); setDials(false); }} accessibilityRole="button" accessibilityState={{ selected: d === dial }} style={{ paddingHorizontal: 14, height: 36, borderRadius: 999, justifyContent: 'center', backgroundColor: d === dial ? t.violet : t.surface, borderWidth: 1, borderColor: d === dial ? t.violet : t.line }}>
              <Text style={{ fontFamily: font.b, fontSize: 14, color: d === dial ? '#fff' : t.ink }}>{d}</Text></Pressable>))}</View>}
        </View>
      )}
      {mode !== 'forgot' && (
        <View style={{ gap: 8 }}>
          <Field icon="lock" value={v.pw} onChange={set('pw')} placeholder={tr('password')} secure show={show} onToggle={() => setShow((x) => !x)} eyeLabels={[s('showPw'), s('hidePw')]} error={show_('pw')} onBlur={blur('pw')} inputRef={pwR} last={!signup} onNext={() => (signup ? undefined : submit())}
            props={{ autoCapitalize: 'none', autoComplete: signup ? 'new-password' : 'current-password', textContentType: signup ? 'newPassword' : 'password', passwordRules: signup ? 'minlength: 8; maxlength: 128;' : undefined }} />
          {signup && (
            <View style={{ gap: 6, paddingHorizontal: 4 }}>
              <View style={{ flexDirection: 'row', gap: 4 }}>{[1, 2, 3].map((i) => <View key={i} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: v.pw && i <= Math.max(sc, 1) ? scCol : t.line }} />)}</View>
              <Text style={{ fontFamily: font.s, fontSize: 12.5, color: t.muted }}>{v.pw ? `${s(`s${Math.max(sc, 1)}`)} · ${s('pwHint')}` : s('pwHint')}</Text>
            </View>
          )}
        </View>
      )}
      {signup && <Field icon="gift" value={v.ref} onChange={set('ref')} placeholder={s('refLbl')} props={{ autoCapitalize: 'characters', autoCorrect: false, maxLength: 40 }} />}
      {signup && (
        <View style={{ gap: 12 }}>
          <Check on={terms} onPress={() => { setTerms((x) => !x); setTouched((p) => ({ ...p, terms: true })); }} error={show_('terms')}>
            <Text style={{ fontFamily: font.s, fontSize: 13.5, lineHeight: 19, color: t.muted }}>{s('agree1')}{link('/legal/terms', s('terms'))}{s('agree2')}{link('/legal/privacy', s('privacy'))}</Text>
          </Check>
          <Check on={mkt} onPress={() => setMkt((x) => !x)}><Text style={{ fontFamily: font.s, fontSize: 13.5, lineHeight: 19, color: t.muted }}>{s('mkt')}</Text></Check>
        </View>
      )}
      {banner && (
        <View accessibilityRole="alert" style={{ gap: 8, padding: 12, borderRadius: 14, backgroundColor: t.gsoft }}>
          <Text style={{ fontFamily: font.s, fontSize: 13.5, lineHeight: 19, color: t.gink }}>{banner.text}</Text>
          {banner.retry && <Text onPress={submit} accessibilityRole="button" style={{ fontFamily: font.b, fontSize: 14, color: t.gink }}>{s('retry')}</Text>}
        </View>
      )}
      {msg && <Text style={{ fontFamily: font.s, fontSize: 13, color: t.ok }}>{msg}</Text>}
      <Button label={busy ? '…' : cta} onPress={submit} disabled={busy} />
    </View>
  );

  const switchLink = mode !== 'forgot' && (
    <Text onPress={() => (variant === 'sheet' || onAuthed ? setMode(mode === 'signin' ? 'signup' : 'signin') : router.replace({ pathname: mode === 'signin' ? '/auth/signup' : '/auth', params: sp.next ? { next: sp.next } : {} } as any))}
      accessibilityRole="button" style={{ fontFamily: font.s, fontSize: 14, color: t.muted, textAlign: 'center', paddingVertical: 6 }}>
      {mode === 'signin' ? tr('noAccount') : tr('haveAccount')} <Text style={{ color: t.vtext, fontFamily: font.b }}>{mode === 'signin' ? tr('signUp') : tr('signIn')}</Text></Text>
  );
  const forgotLink = mode === 'signin' && <Text onPress={() => router.push('/auth/forgot')} accessibilityRole="link" style={{ fontFamily: font.s, fontSize: 14, color: t.vtext, textAlign: 'center', paddingVertical: 6 }}>{tr('forgot')}</Text>;

  // F08: the sign-in step inside a booking, shown as the body of a bottom sheet. Signing in saves the session, which the booking step reacts to.
  if (variant === 'sheet') {
    return (
      <View style={{ gap: 12 }}>
        {intro ? <Text style={{ fontFamily: font.s, fontSize: 14.5, lineHeight: 20, color: t.muted }}>{intro}</Text> : null}
        {body}{forgotLink}{switchLink}
      </View>
    );
  }
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1, backgroundColor: t.canvas }}>
      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={{ padding: 16, paddingTop: ins.top + 32, paddingBottom: ins.bottom + 40, gap: 14 }}>
        <Wordmark height={30} color={t.dark ? '#f5f2fa' : undefined} />
        <Text style={{ fontFamily: font.x, fontSize: 28, letterSpacing: -0.8, color: t.ink, marginTop: 20 }}>{title}</Text>
        {intro || signup ? <Text style={{ fontFamily: font.s, fontSize: 14.5, lineHeight: 20, color: t.muted }}>{intro ?? s('intro')}</Text> : null}
        {body}{forgotLink}{switchLink}
        <Text onPress={() => (onGuest ? onGuest() : router.dismissAll())} accessibilityRole="button" style={{ fontFamily: font.s, fontSize: 14, color: t.muted, textAlign: 'center', marginTop: 4 }}>{tr('continueGuest')}</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
