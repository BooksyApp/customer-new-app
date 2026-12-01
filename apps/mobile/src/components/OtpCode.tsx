import React, { useEffect, useRef, useState } from 'react';
import { Platform, TextInput, View } from 'react-native';
import { Text } from '@/components/Text';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';

/**
 * Six boxes for an email code. One real (transparent) input sits on top of them, so the OS
 * one-time-code autofill (iOS Mail / Android / web autocomplete="one-time-code"), a paste of
 * "123 456" and typing all land in the same place. Calls onComplete once six digits are in.
 */
export function OtpCode({ value, onChange, onComplete, error, autoFocus = true, label }: {
  value: string; onChange: (v: string) => void; onComplete?: (v: string) => void; error?: boolean; autoFocus?: boolean; label: string;
}) {
  const { t } = useTheme();
  const ref = useRef<TextInput>(null);
  const [focused, setFocused] = useState(false);
  useEffect(() => { if (autoFocus) { const id = setTimeout(() => ref.current?.focus(), 250); return () => clearTimeout(id); } }, [autoFocus]);
  const set = (raw: string) => {
    const d = raw.replace(/\D/g, '').slice(0, 6);
    onChange(d);
    if (d.length === 6 && d !== value) onComplete?.(d);
  };
  return (
    <View style={{ position: 'relative' }}>
      <View style={{ flexDirection: 'row', gap: 8, justifyContent: 'space-between' }} pointerEvents="none">
        {Array.from({ length: 6 }).map((_, i) => {
          const ch = value[i] ?? '';
          const active = focused && (i === value.length || (i === 5 && value.length === 6));
          return (
            <View key={i} style={{ flex: 1, maxWidth: 56, aspectRatio: 0.86, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: t.surface,
              borderWidth: active || error ? 1.5 : 1, borderColor: error ? t.gink : active ? t.violet : t.line }}>
              <Text style={{ fontFamily: font.x, fontSize: 24, color: t.ink }}>{ch}</Text>
            </View>
          );
        })}
      </View>
      <TextInput
        ref={ref} value={value} onChangeText={set} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
        keyboardType="number-pad" inputMode="numeric" maxLength={Platform.OS === 'web' ? 12 : 6}
        textContentType="oneTimeCode" autoComplete={Platform.OS === 'android' ? 'sms-otp' : 'one-time-code'}
        accessibilityLabel={label} caretHidden selectionColor="transparent"
        style={[{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, color: 'transparent', fontSize: 1, opacity: Platform.OS === 'web' ? 0.011 : 0.02 },
          Platform.OS === 'web' ? ({ outlineStyle: 'none', caretColor: 'transparent' } as any) : null]}
      />
    </View>
  );
}

/** Seconds left until `until` (ms epoch), ticking each second. */
export function useCountdown(until: number) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (until <= Date.now()) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [until]);
  return Math.max(0, Math.ceil((until - now) / 1000));
}
