import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { BottomSheet } from '@/components/BottomSheet';
import { Text } from '@/components/Text';
import { Icon } from '@/components/Icon';
import { Button } from '@/components/ui';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { ensureLocation, ensurePhotos, introSeen, markIntroSeen } from '@/lib/permissions';

/** First launch: one friendly screen, then the real OS prompts. Later requests happen at the point of use. */
export function PermissionIntro() {
  const { t } = useTheme(); const [open, setOpen] = useState(false);
  useEffect(() => { introSeen().then((seen) => { if (!seen) setOpen(true); }); }, []);
  const go = async () => { setOpen(false); await markIntroSeen(); await ensureLocation(); await ensurePhotos(); };
  const skip = () => { setOpen(false); markIntroSeen(); };
  const row = (icon: string, title: string, text: string) => (
    <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center', marginTop: 16 }}>
      <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: t.vsoft, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon as any} size={20} color={t.vtext} /></View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: font.b, fontSize: 15.5, color: t.ink }}>{title}</Text>
        <Text style={{ fontFamily: font.m, fontSize: 13.5, lineHeight: 19, color: t.muted }}>{text}</Text>
      </View>
    </View>);
  return (
    <BottomSheet open={open} onClose={skip}>
      <View style={{ padding: 22, paddingBottom: 30 }}>
        <Text style={{ fontFamily: font.x, fontSize: 24, letterSpacing: -0.6, color: t.ink }}>Daha rahat istifadə üçün</Text>
        {row('pin', 'Xəritə üçün məkan', 'Yaxınınızdakı salonları xəritədə göstərmək üçün.')}
        {row('img', 'Şəkil seçmək üçün qalereya', 'Profil şəkli və yoxlama üçün şəkil seçmək üçün.')}
        <Button label="Davam et" onPress={go} style={{ marginTop: 24 }} />
        <Button label="İndi yox" kind="soft" onPress={skip} style={{ marginTop: 8 }} />
      </View>
    </BottomSheet>
  );
}
