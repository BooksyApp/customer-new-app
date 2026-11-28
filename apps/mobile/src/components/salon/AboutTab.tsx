import React from 'react';
import { Linking, Platform, Share, View } from 'react-native';
import { Pressable } from '@/components/Pressable';
import { Text } from '@/components/Text';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { Icon } from '@/components/Icon';
import { Button } from '@/components/ui';
import { MapPanel } from '@/components/Map';
import type { HoursDay, SalonDetail } from '@/lib/api-salon';
import { addressLine, bakuDow } from '@/lib/format';

const DAYS = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'];
const DAY_AZ = ['Bazar ertəsi', 'Çərşənbə axşamı', 'Çərşənbə', 'Cümə axşamı', 'Cümə', 'Şənbə', 'Bazar'];

/** Artifact F16: map with address and directions, opening hours (today highlighted), contact actions. */
export function AboutTab({ salon, hours }: { salon: SalonDetail; hours: HoursDay[] }) {
  const { t } = useTheme();
  const today = bakuDow();
  const hasGeo = salon.latitude != null && salon.longitude != null;
  const center = { latitude: salon.latitude ?? 40.4093, longitude: salon.longitude ?? 49.8671 };
  const where = addressLine(salon.address, salon.city);
  // Directions in the phone's own maps app (Apple Maps on iPhone, the default geo handler on Android); the web link is the fallback.
  const directions = () => {
    if (!hasGeo) return;
    const { latitude: la, longitude: lo } = center;
    const web = `https://www.google.com/maps/dir/?api=1&destination=${la},${lo}`;
    const native = Platform.select({ ios: `http://maps.apple.com/?daddr=${la},${lo}&q=${encodeURIComponent(salon.name)}`, android: `geo:${la},${lo}?q=${la},${lo}(${encodeURIComponent(salon.name)})`, default: web }) ?? web;
    Linking.openURL(native).catch(() => Linking.openURL(web).catch(() => {}));
  };

  return (
    <View style={{ marginTop: 14, gap: 14 }}>
      {!!salon.about && <Text style={{ fontFamily: font.m, fontSize: 14, color: t.ink, lineHeight: 21 }}>{salon.about}</Text>}
      {hasGeo && (
        <Pressable noScale onPress={directions} accessibilityRole="button" accessibilityLabel="Marşrut">
          <MapPanel style={{ height: 170 }} interactive={false} zoom={15} center={center} markers={[{ id: salon.id, ...center, title: salon.name }]} />
        </Pressable>
      )}
      {!!where && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text numberOfLines={3} style={{ fontFamily: font.b, fontSize: 14.5, lineHeight: 20, color: t.ink }}>{where}</Text>
          </View>
          {hasGeo && <Button kind="soft" size="sm" label="Marşrut" onPress={directions} />}
        </View>
      )}
      {hours.length > 0 && (
        <View>
          {DAYS.map((d, i) => {
            const h = hours.find((x) => x.day === d);
            const on = i === today;
            const text = h?.enabled && h.start && h.end ? `${h.start}–${h.end}` : 'Bağlı';
            return (
              <View key={d} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 7, borderBottomWidth: i < 6 ? 1 : 0, borderBottomColor: t.line }}>
                <Text style={{ fontFamily: on ? font.x : font.s, fontSize: 13.5, color: on ? t.ink : t.muted }}>{on ? `Bu gün, ${DAY_AZ[i].toLowerCase()}` : DAY_AZ[i]}</Text>
                <Text style={{ fontFamily: on ? font.x : font.s, fontSize: 13.5, color: on ? t.ink : t.muted }}>{text}</Text>
              </View>
            );
          })}
        </View>
      )}
      <View style={{ flexDirection: 'row', marginTop: 12 }}>
        {!!salon.phone && (
          <Pressable onPress={() => Linking.openURL(`tel:${salon.phone}`).catch(() => {})} accessibilityRole="button" accessibilityLabel="Zəng"
            style={{ width: '25%', alignItems: 'center', gap: 6, paddingVertical: 4 }}>
            <View style={{ width: 52, height: 52, borderRadius: 18, backgroundColor: t.surface, alignItems: 'center', justifyContent: 'center', boxShadow: `0px 4px 20px rgba(29,23,48,${t.dark ? 0 : 0.12})` }}>
              <Icon name="phone" size={22} color={t.vtext} />
            </View>
            <Text style={{ fontFamily: font.b, fontSize: 11.5, color: t.ink }}>Zəng</Text>
          </Pressable>
        )}
        <Pressable onPress={() => Share.share({ message: salon.name }).catch(() => {})} accessibilityRole="button" accessibilityLabel="Paylaş"
          style={{ width: '25%', alignItems: 'center', gap: 6, paddingVertical: 4 }}>
          <View style={{ width: 52, height: 52, borderRadius: 18, backgroundColor: t.surface, alignItems: 'center', justifyContent: 'center', boxShadow: `0px 4px 20px rgba(29,23,48,${t.dark ? 0 : 0.12})` }}>
            <Icon name="share" size={22} color={t.vtext} />
          </View>
          <Text style={{ fontFamily: font.b, fontSize: 11.5, color: t.ink }}>Paylaş</Text>
        </Pressable>
      </View>
    </View>
  );
}
