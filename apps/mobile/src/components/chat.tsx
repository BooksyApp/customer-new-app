import React, { useEffect, useRef } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Pressable } from '@/components/Pressable';
import { Text } from '@/components/Text';
import { Icon } from '@/components/Icon';
import { useTheme } from '@/theme/ThemeContext';
import { cardShadow, ctaShadow, font } from '@/theme/tokens';

export type Bubble = { id: string; out: boolean; body: string; time: string; who?: string; status?: 'sending' | 'failed'; onRetry?: () => void };

/** Artifact .chat + .bub: out = violet (br 6 bottom-right), in = surface (br 6 bottom-left), max 76%. */
export function Bubbles({ items, sys }: { items: Bubble[]; sys?: string }) {
  const { t } = useTheme(); const ref = useRef<ScrollView>(null);
  useEffect(() => { setTimeout(() => ref.current?.scrollToEnd({ animated: true }), 50); }, [items.length]);
  return (
    <ScrollView ref={ref} style={{ flex: 1 }} contentContainerStyle={{ padding: 16, gap: 8 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      {items.map((b) => (
        <Pressable key={b.id} disabled={b.status !== 'failed'} onPress={b.onRetry} noScale accessibilityLabel={b.body}
          style={[{ maxWidth: '76%', paddingVertical: 10, paddingHorizontal: 13, borderRadius: 20, alignSelf: b.out ? 'flex-end' : 'flex-start', backgroundColor: b.out ? t.violet : t.surface, borderBottomRightRadius: b.out ? 6 : 20, borderBottomLeftRadius: b.out ? 20 : 6, opacity: b.status === 'sending' ? 0.7 : 1 }, b.out ? null : (cardShadow as any)]}>
          {b.who ? <Text style={{ fontFamily: font.b, fontSize: 12, color: t.vtext, marginBottom: 2 }}>{b.who}</Text> : null}
          <Text selectable style={{ fontFamily: font.m, fontSize: 14, lineHeight: 19.6, color: b.out ? '#fff' : t.ink }}>{b.body}</Text>
          <Text style={{ fontFamily: font.s, fontSize: 10.5, opacity: 0.65, marginTop: 3, textAlign: 'right', color: b.out ? '#fff' : t.ink }}>{b.status === 'failed' ? '!' : b.time}</Text>
        </Pressable>))}
      {sys ? <Text style={{ textAlign: 'center', fontFamily: font.s, fontSize: 12, color: t.muted, marginTop: 4 }}>{sys}</Text> : null}
    </ScrollView>
  );
}
/** .comp2: 44px field + 44px violet send circle, top hairline, canvas .96. */
export function Composer({ value, onChange, onSend, placeholder, disabled, max }: { value: string; onChange: (v: string) => void; onSend: () => void; placeholder: string; disabled?: boolean; max?: number }) {
  const { t } = useTheme(); const ins = useSafeAreaInsets(); const can = value.trim().length > 0 && !disabled;
  return (
    <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', paddingTop: 10, paddingHorizontal: 12, paddingBottom: Math.max(ins.bottom, 12), borderTopWidth: 1, borderTopColor: t.line, backgroundColor: t.dark ? 'rgba(20,17,29,.96)' : 'rgba(251,247,242,.96)' }}>
      <TextInput value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={t.dark ? '#7d7390' : '#9a8f83'} editable={!disabled} maxLength={max} accessibilityLabel={placeholder} multiline onSubmitEditing={onSend}
        style={{ flex: 1, minHeight: 44, maxHeight: 110, borderRadius: 22, backgroundColor: t.surface, borderWidth: 1, borderColor: t.line, paddingHorizontal: 16, paddingTop: Platform.OS === 'ios' ? 12 : 10, paddingBottom: Platform.OS === 'ios' ? 12 : 10, fontFamily: font.m, fontSize: 14, color: t.ink, outlineStyle: 'none' } as any} />
      <Pressable onPress={onSend} disabled={!can} accessibilityRole="button" accessibilityLabel="send" style={[{ width: 44, height: 44, borderRadius: 22, backgroundColor: t.violet, alignItems: 'center', justifyContent: 'center', opacity: can ? 1 : 0.45 }, ctaShadow as any]}><Icon name="send" size={18} color="#fff" /></Pressable>
    </View>
  );
}
export const Kav = ({ children }: { children: React.ReactNode }) => <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>{children}</KeyboardAvoidingView>;
