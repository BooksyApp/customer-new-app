import React from 'react';
import { Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { Icon } from '@/components/Icon';
import { Photo } from '@/components/ui';
import { dayLabel, hhmm } from '@/lib/format';
import type { SalonStaff } from '@/lib/api-salon';

/** Artifact F14: two-column portrait cards with rating and the next free time. */
export function TeamTab({ staff }: { staff: SalonStaff[] }) {
  const { t } = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10, marginTop: 14 }}>
      {staff.map((m) => (
        <View key={m.id} style={{ width: '48.5%', height: 214, borderRadius: 20, overflow: 'hidden', backgroundColor: t.fill, shadowColor: '#1d1730', shadowOpacity: 0.12, shadowRadius: 12, shadowOffset: { width: 0, height: 8 }, elevation: 3 }}>
          <Photo uri={m.avatarUrl} name={m.fullName} w={300} pos="50% 20%" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
          <LinearGradient colors={['rgba(29,23,48,0)', 'rgba(29,23,48,.85)']} locations={[0.45, 1]} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
          {m.rating != null && (
            <View style={{ position: 'absolute', top: 10, left: 10, flexDirection: 'row', alignItems: 'center', gap: 5, height: 24, paddingHorizontal: 9, borderRadius: 999, backgroundColor: 'rgba(255,255,255,.92)' }}>
              <Icon name="star" size={13} color={t.star} filled />
              <Text style={{ fontFamily: font.b, fontSize: 11.5, color: '#1d1730' }}>{`${m.rating.toFixed(1).replace('.', ',')} · ${m.reviewCount}`}</Text>
            </View>
          )}
          <View style={{ position: 'absolute', left: 12, right: 12, bottom: 12 }}>
            <Text numberOfLines={1} style={{ fontFamily: font.x, fontSize: 16, color: '#fff' }}>{m.fullName}</Text>
            {!!m.role && <Text numberOfLines={1} style={{ fontFamily: font.s, fontSize: 12, color: 'rgba(255,255,255,.9)', marginTop: 2 }}>{m.role}</Text>}
            {m.nextFree && (
              <View style={{ alignSelf: 'flex-start', height: 24, justifyContent: 'center', paddingHorizontal: 9, borderRadius: 999, backgroundColor: 'rgba(255,255,255,.2)', marginTop: 6 }}>
                <Text style={{ fontFamily: font.b, fontSize: 11.5, color: '#fff' }}>{`${dayLabel(m.nextFree)} ${hhmm(m.nextFree)}`}</Text>
              </View>
            )}
          </View>
        </View>
      ))}
    </View>
  );
}
