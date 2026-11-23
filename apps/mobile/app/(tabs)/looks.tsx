import React from 'react';
import { View } from 'react-native';
import { Text } from '@/components/Text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeContext';
import { useI18n } from '@/i18n';
import { font } from '@/theme/tokens';

export default function Screen() {
  const { t } = useTheme(); const { t: tr } = useI18n(); const ins = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: t.canvas, paddingTop: ins.top + 24, paddingHorizontal: 16 }}>
      <Text style={{ fontFamily: font.x, fontSize: 28, letterSpacing: -0.8, color: t.ink }}>{tr('tabLooks')}</Text>
    </View>
  );
}
