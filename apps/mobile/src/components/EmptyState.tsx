import React from 'react';
import { View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable } from '@/components/Pressable';
import { Text } from '@/components/Text';
import { Icon } from '@/components/Icon';
import { useTheme } from '@/theme/ThemeContext';
import { aura, ctaShadow, font } from '@/theme/tokens';

/** The one empty state: aura-gradient tile with a line icon, bold title, one short sentence, one primary button.
 *  `dark` is for the full-bleed dark Looks tab. */
export function EmptyState({ icon, title, text, cta, onCta, dark = false, style }: { icon: string; title: string; text?: string; cta?: string; onCta?: () => void; dark?: boolean; style?: any }) {
  const { t } = useTheme();
  const ink = dark ? '#fff' : t.ink; const sub = dark ? 'rgba(255,255,255,.72)' : t.muted;
  return (
    <View style={[{ alignItems: 'center', paddingVertical: 36, paddingHorizontal: 28 }, style]}>
      <LinearGradient colors={dark ? ['rgba(160,138,255,.55)', 'rgba(255,160,184,.4)'] : [...aura]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ width: 76, height: 76, borderRadius: 24, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={32} color={dark ? '#fff' : '#5b3fd6'} />
      </LinearGradient>
      <Text style={{ fontFamily: font.x, fontSize: 21, letterSpacing: -0.4, color: ink, textAlign: 'center', marginTop: 18 }}>{title}</Text>
      {text ? <Text style={{ fontFamily: font.m, fontSize: 14.5, lineHeight: 21, color: sub, textAlign: 'center', marginTop: 6, maxWidth: 300 }}>{text}</Text> : null}
      {cta ? (
        <Pressable onPress={onCta} accessibilityRole="button" style={[{ marginTop: 20, height: 48, paddingHorizontal: 26, borderRadius: 24, backgroundColor: '#6f52ed', alignItems: 'center', justifyContent: 'center' }, ctaShadow as any]}>
          <Text style={{ fontFamily: font.b, fontSize: 15, color: '#fff' }}>{cta}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
