import React, { useEffect, useState } from 'react';
import { ScrollView, StyleProp, TextInput, TextInputProps, View, ViewStyle } from 'react-native';
import { router, usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Pressable } from '@/components/Pressable';
import { Text } from '@/components/Text';
import { Icon } from '@/components/Icon';
import { BookNav } from '@/components/booking-ui';
import { Button, MeshBg } from '@/components/ui';
import { ChatGuestBody, GiftGuestBody, PayGuestBody, useShowcase } from '@/components/acct-hero';
import { useTheme } from '@/theme/ThemeContext';
import { useI18n } from '@/i18n';
import { cardShadow, font } from '@/theme/tokens';
import { getSession, onSession, type Session } from '@/lib/session';

export const useSession = (): Session | null => {
  const [s, setS] = useState(getSession());
  useEffect(() => onSession(setS), []);
  return s;
};

/** Account page shell: canvas, optional mesh (artifact .mesh), nav (.nav 48px), scroll body with 16px gutters. */
export function Page({ title, sub, mesh, right, children, scroll = true, footer }: { title: string; sub?: string; mesh?: boolean; right?: React.ReactNode; children: React.ReactNode; scroll?: boolean; footer?: React.ReactNode }) {
  const { t } = useTheme(); const ins = useSafeAreaInsets();
  const body = <View style={{ paddingHorizontal: 16, paddingBottom: 28 + (footer ? 0 : ins.bottom) }}>{children}</View>;
  return (
    <View style={{ flex: 1, backgroundColor: t.canvas, paddingTop: ins.top }}>
      {mesh && <MeshBg height={300} />}
      <View style={{ paddingHorizontal: 16 }}><BookNav title={title} sub={sub} /></View>
      {scroll ? <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} style={{ flex: 1 }}>{body}</ScrollView> : <View style={{ flex: 1 }}>{children}</View>}
      {footer}
    </View>
  );
}
/** Tab-level title (.ttl 34/800, optional 14/600 muted sub). */
export function Title({ title, sub }: { title: string; sub?: string }) {
  const { t } = useTheme();
  return (
    <View style={{ paddingTop: 8, paddingBottom: 12 }}>
      <Text style={{ fontFamily: font.x, fontSize: 34, letterSpacing: -1, color: t.ink }}>{title}</Text>
      {sub ? <Text style={{ fontFamily: font.s, fontSize: 14, color: t.muted, marginTop: 2 }}>{sub}</Text> : null}
    </View>
  );
}
export function HSec({ title, action, onAction, style }: { title: string; action?: string; onAction?: () => void; style?: StyleProp<ViewStyle> }) {
  const { t } = useTheme();
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 12 }, style]}>
      <Text style={{ fontFamily: font.x, fontSize: 20, letterSpacing: -0.2, color: t.ink }}>{title}</Text>
      {action ? <Pressable onPress={onAction}><Text style={{ fontFamily: font.s, fontSize: 13, color: t.vtext }}>{action}</Text></Pressable> : null}
    </View>
  );
}
export const GLbl = ({ children }: { children: string }) => { const { t } = useTheme(); return <Text style={{ fontFamily: font.x, fontSize: 12, letterSpacing: 0.96, textTransform: 'uppercase', color: t.muted, marginTop: 16, marginHorizontal: 4 }}>{children}</Text>; };

/** .sgrp: surface group, radius 16, .5px line, rows min 52 with 1px dividers. */
export function Group({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const { t } = useTheme();
  const kids = React.Children.toArray(children).filter(Boolean);
  return <View style={[{ backgroundColor: t.surface, borderRadius: 16, borderWidth: 0.5, borderColor: t.line, paddingHorizontal: 14, marginTop: 8 }, style]}>{kids.map((c, i) => <View key={i} style={{ borderBottomWidth: i === kids.length - 1 ? 0 : 1, borderBottomColor: t.line }}>{c}</View>)}</View>;
}
export function Row({ icon, label, sub, value, onPress, danger, right, badge, loading }: { icon?: string; label: string; sub?: string; value?: string; onPress?: () => void; danger?: boolean; right?: React.ReactNode; badge?: number; loading?: boolean }) {
  const { t } = useTheme();
  const col = danger ? '#b42318' : t.ink;
  const inner = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, opacity: loading ? 0.5 : 1 }}>
      {icon ? <Icon name={icon} size={20} color={danger ? '#b42318' : t.vtext} /> : null}
      <View style={{ flex: 1, paddingVertical: sub ? 8 : 0 }}>
        <Text style={{ fontFamily: font.s, fontSize: 14.5, color: col }}>{label}</Text>
        {sub ? <Text style={{ fontFamily: font.m, fontSize: 12, color: t.muted, marginTop: 1 }}>{sub}</Text> : null}
      </View>
      {badge ? <View style={{ minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6, backgroundColor: t.violet, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontFamily: font.x, fontSize: 12, color: '#fff' }}>{badge > 99 ? '99+' : badge}</Text></View> : null}
      {value ? <Text style={{ fontFamily: font.s, fontSize: 13, color: t.muted }}>{value}</Text> : null}
      {right}
      {onPress && !right ? <Icon name="chev" size={16} color={t.ink3} /> : null}
    </View>
  );
  return onPress ? <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} noScale>{inner}</Pressable> : inner;
}
/** .tog 50x30, knob 24, off = #e3dace. */
export function Toggle({ on, onChange, label, disabled }: { on: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  const { t } = useTheme();
  return (
    <Pressable onPress={() => onChange(!on)} disabled={disabled} accessibilityRole="switch" accessibilityState={{ checked: on, disabled }} accessibilityLabel={label} noScale
      style={{ width: 50, height: 30, borderRadius: 15, backgroundColor: on ? t.violet : t.dark ? t.fill2 : '#e3dace', opacity: disabled ? 0.5 : 1 }}>
      <View style={{ position: 'absolute', top: 3, left: on ? 23 : 3, width: 24, height: 24, borderRadius: 12, backgroundColor: '#fff' }} />
    </Pressable>
  );
}
/** .tg 24px pill. */
export function Tag({ kind = 's', label, icon }: { kind?: 'v' | 'g' | 'ok' | 'k' | 's' | 'w' | 'gl'; label: string; icon?: string }) {
  const { t } = useTheme();
  const m = { v: [t.vsoft, t.vtext], g: [t.gsoft, t.gink], ok: [t.oksoft, t.ok], k: [t.ink, t.canvas], s: [t.fill2, t.muted], w: ['rgba(255,255,255,.92)', '#1d1730'], gl: ['rgba(255,255,255,.2)', '#fff'] }[kind];
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, height: 24, paddingHorizontal: 9, borderRadius: 12, backgroundColor: m[0], alignSelf: 'flex-start' }}>
      {icon ? <Icon name={icon} size={13} color={m[1]} /> : null}
      <Text style={{ fontFamily: font.b, fontSize: 11.5, color: m[1] }}>{label}</Text>
    </View>
  );
}
/** .fld2: 58 high, radius 16, 1px line (violet 2px when focused), 11.5 label + 15.5 value. */
export const Field = React.forwardRef<TextInput, TextInputProps & { label: string; error?: boolean; trailing?: React.ReactNode }>(function Field({ label, error, trailing, style, onFocus, onBlur, ...p }, ref) {
  const { t } = useTheme(); const [on, setOn] = useState(false);
  return (
    <View style={{ height: p.multiline ? undefined : 58, minHeight: 58, borderRadius: 16, backgroundColor: t.surface, borderWidth: on || error ? 2 : 1, borderColor: error ? '#d92d20' : on ? t.violet : t.line, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: on || error ? 15 : 16, marginTop: 10 }}>
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <Text style={{ fontFamily: font.s, fontSize: 11.5, color: on ? t.vtext : t.muted }}>{label}</Text>
        <TextInput ref={ref} placeholderTextColor={t.dark ? '#7d7390' : '#b3a899'} accessibilityLabel={label} {...p} onFocus={(e) => { setOn(true); onFocus?.(e); }} onBlur={(e) => { setOn(false); onBlur?.(e); }}
          style={[{ fontFamily: font.s, fontSize: 15.5, color: t.ink, padding: 0, paddingVertical: p.multiline ? 6 : 0, minHeight: 20, outlineStyle: 'none' } as any, style]} />
      </View>
      {trailing}
    </View>
  );
});
/** .sg segmented control: 4 padding, 38 high pills, bg fill2. */
export function Seg<T extends string>({ items, value, onChange }: { items: { k: T; label: string }[]; value: T; onChange: (k: T) => void }) {
  const { t } = useTheme();
  return (
    <View style={{ flexDirection: 'row', padding: 4, borderRadius: 999, backgroundColor: t.fill2 }}>
      {items.map((i) => { const on = i.k === value; return (
        <Pressable key={i.k} onPress={() => onChange(i.k)} accessibilityRole="tab" accessibilityState={{ selected: on }} noScale style={{ flex: 1, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? t.surface : 'transparent', ...(on ? { boxShadow: '0 2px 8px -3px rgba(29,23,48,.3)' } : null) } as any}>
          <Text style={{ fontFamily: font.x, fontSize: 14, color: on ? t.ink : t.muted }}>{i.label}</Text>
        </Pressable>); })}
    </View>
  );
}
export function Chip({ label, on, onPress }: { label: string; on?: boolean; onPress?: () => void }) {
  const { t } = useTheme();
  return <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: !!on }} style={{ height: 38, paddingHorizontal: 15, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? t.ink : t.surface, borderWidth: on ? 0 : 1, borderColor: t.line }}><Text style={{ fontFamily: font.s, fontSize: 14, color: on ? t.canvas : t.ink }}>{label}</Text></Pressable>;
}
export const Card = ({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) => { const { t } = useTheme(); return <View style={[{ backgroundColor: t.surface, borderRadius: 16, padding: 12 }, cardShadow as any, style]}>{children}</View>; };

/** Empty / unavailable / error state with an aura icon tile, as the artifact's F25 empty. */
export function Empty({ icon, title, text, cta, onCta }: { icon: string; title: string; text?: string; cta?: string; onCta?: () => void }) {
  const { t } = useTheme();
  return (
    <View style={{ alignItems: 'center', paddingVertical: 40, paddingHorizontal: 12, gap: 8 }}>
      <View style={{ width: 64, height: 64, borderRadius: 20, backgroundColor: t.vsoft, alignItems: 'center', justifyContent: 'center', marginBottom: 6 }}><Icon name={icon} size={28} color={t.vtext} /></View>
      <Text style={{ fontFamily: font.x, fontSize: 20, color: t.ink, textAlign: 'center' }}>{title}</Text>
      {text ? <Text style={{ fontFamily: font.s, fontSize: 14, lineHeight: 20, color: t.muted, textAlign: 'center' }}>{text}</Text> : null}
      {cta ? <Button label={cta} onPress={onCta} size="md" style={{ marginTop: 10 }} /> : null}
    </View>
  );
}
/** Signed-out state of every account page (F84, F87, F89, F91): a mesh icon tile, one promise, sign in + sign up. Both return to this page through ?next. */
export function SignedOut({ title, icon = 'user', h, p, kind, next }: { title: string; icon?: string; h?: string; p?: string; kind?: 'chat' | 'pay' | 'gift'; next?: string }) {
  const { t } = useTheme(); const { t: tr } = useI18n(); const path = usePathname();
  const salons = useShowcase(6);
  const nx = encodeURIComponent(next || path || '/');
  const onIn = () => router.push(`/auth?next=${nx}` as any); const onUp = () => router.push(`/auth/signup?next=${nx}` as any);
  if (kind) {
    return (
      <Page title={title} mesh>
        {kind === 'chat' ? <ChatGuestBody salons={salons} onIn={onIn} onUp={onUp} /> : kind === 'pay' ? <PayGuestBody onIn={onIn} onUp={onUp} /> : <GiftGuestBody salons={salons} onIn={onIn} onUp={onUp} />}
      </Page>
    );
  }
  return (
    <Page title={title} mesh>
      <View style={{ alignItems: 'center', paddingTop: 72 }}>
        <View style={{ width: 84, height: 84, borderRadius: 28, backgroundColor: t.vsoft, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={36} color={t.vtext} /></View>
        <Text style={{ fontFamily: font.x, fontSize: 22, letterSpacing: -0.4, color: t.ink, textAlign: 'center', marginTop: 22 }}>{h ?? tr('acNeedSignIn')}</Text>
        <Text style={{ fontFamily: font.s, fontSize: 14.5, lineHeight: 20, color: t.muted, textAlign: 'center', marginTop: 6, paddingHorizontal: 14 }}>{p ?? tr('bkGuestText')}</Text>
        <View style={{ alignSelf: 'stretch', marginTop: 20, gap: 8 }}>
          <Button label={tr('signIn')} onPress={onIn} style={{ width: '100%' }} />
          <Button kind="outline" label={tr('signUp')} onPress={onUp} style={{ width: '100%' }} />
        </View>
      </View>
    </Page>
  );
}
/** Runs a loader for the signed-in token; exposes data / error / reload. */
export function useLoad<T>(fn: (tk: string) => Promise<T>, deps: React.DependencyList = []) {
  const s = useSession(); const tk = s?.token;
  const [d, setD] = useState<T | null>(null); const [err, setErr] = useState(false); const [n, setN] = useState(0);
  useEffect(() => { if (!tk) return; let live = true; setErr(false); fn(tk).then((v) => live && setD(v)).catch(() => live && setErr(true)); return () => { live = false; }; }, [tk, n, ...deps]); // eslint-disable-line react-hooks/exhaustive-deps
  return { d, err, loading: !!tk && d === null && !err, reload: () => setN((x) => x + 1), setD, token: tk ?? null, session: s };
}
