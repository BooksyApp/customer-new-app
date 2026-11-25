import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import * as Location from 'expo-location';
import * as ImagePicker from 'expo-image-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BottomSheet } from '@/components/BottomSheet';
import { Pressable } from '@/components/Pressable';
import { Text } from '@/components/Text';
import { Icon } from '@/components/Icon';
import { LinearGradient } from 'expo-linear-gradient';
import { Button } from '@/components/ui';
import { useTheme } from '@/theme/ThemeContext';
import { aura, font } from '@/theme/tokens';
import { ensureLocation, ensurePhotos, openAppSettings, type PermResult } from '@/lib/permissions';

/**
 * F53 Məkan icazəsi: our own explanation BEFORE the system prompt (map with free-slot pills), 'Rayonu özüm seçim' for those who decline.
 * Photos get the same sheet language. Both are asked at the point of use, never as a first-launch wall.
 */
export type IntroKind = 'location' | 'photos';
export type IntroResult = { result: PermResult | 'skipped'; district?: string };
type Req = { kind: IntroKind; denied: boolean; resolve: (r: IntroResult) => void };

let host: ((r: Req) => void) | null = null;
const PHOTO_KEY = 'booqi.perm.photos.intro.v1';
export const DISTRICTS = ['Nəsimi', 'Yasamal', 'Nərimanov', 'Nizami', 'Səbail', 'Xətai', 'Binəqədi', 'Xəzər', 'Suraxanı', 'Sabunçu', 'Qaradağ', 'Pirallahı'];

/** Shows our sheet first, then the OS prompt. Resolves 'granted' / 'denied' / 'blocked' / 'skipped' (+ the chosen district). */
export async function askWithIntro(kind: IntroKind): Promise<IntroResult> {
  let p: { granted: boolean; canAskAgain: boolean };
  try { p = kind === 'location' ? await Location.getForegroundPermissionsAsync() : await ImagePicker.getMediaLibraryPermissionsAsync(); } catch { p = { granted: false, canAskAgain: true }; }
  if (p.granted) return { result: 'granted' };
  const denied = !p.canAskAgain;
  if (kind === 'photos' && !denied) {
    let seen = false; try { seen = (await AsyncStorage.getItem(PHOTO_KEY)) === '1'; } catch {}
    if (seen) return { result: await ensurePhotos() };
  }
  if (!host) return { result: kind === 'location' ? await ensureLocation() : await ensurePhotos() };
  return new Promise((resolve) => host!({ kind, denied, resolve }));
}

function MapArt() {
  const pill = (l: number, t: number, label: string, on?: boolean) => (
    <View key={label} style={{ position: 'absolute', left: l - 26, top: t - 14, height: 28, paddingHorizontal: 10, borderRadius: 14, backgroundColor: on ? '#6f52ed' : '#fff', justifyContent: 'center', boxShadow: '0 2px 8px rgba(29,23,48,.2)' } as any}>
      <Text style={{ fontFamily: font.b, fontSize: 12.5, color: on ? '#fff' : '#1d1730' }}>{label}</Text>
    </View>);
  return (
    <View style={{ height: 210, backgroundColor: '#efe9df', overflow: 'hidden' }}>
      <View style={{ position: 'absolute', left: -40, top: 130, width: 300, height: 90, borderRadius: 45, backgroundColor: '#cfdfe6', transform: [{ rotate: '-10deg' }] }} />
      <View style={{ position: 'absolute', left: 250, top: 30, width: 150, height: 70, borderRadius: 14, backgroundColor: '#dce6cf' }} />
      <View style={{ position: 'absolute', left: 0, right: 0, top: 70, height: 12, backgroundColor: '#fff' }} />
      <View style={{ position: 'absolute', left: 180, top: 0, bottom: 0, width: 12, backgroundColor: '#fff' }} />
      <View style={{ position: 'absolute', left: 0, right: 0, top: 150, height: 8, backgroundColor: '#fff', transform: [{ rotate: '8deg' }] }} />
      <View style={{ position: 'absolute', left: 80, top: 0, bottom: 0, width: 8, backgroundColor: '#fff', transform: [{ rotate: '-6deg' }] }} />
      {pill(100, 40, '15:00')}{pill(250, 118, '15:15', true)}{pill(320, 30, '16:30')}{pill(90, 170, '17:00')}
      <View style={{ position: 'absolute', left: 186, top: 100, width: 16, height: 16, borderRadius: 8, backgroundColor: '#6f52ed', borderWidth: 3, borderColor: '#fff', boxShadow: '0 0 0 10px rgba(111,82,237,.18)' } as any} />
    </View>);
}

function PhotoArt() {
  const { t } = useTheme();
  return (
    <LinearGradient colors={[...aura]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ height: 150, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: 84, height: 84, borderRadius: 42, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', borderWidth: 4, borderColor: '#fff', boxShadow: '0 16px 32px -18px rgba(29,23,48,.5)' } as any}>
        <Icon name="img" size={32} color={t.vtext} />
      </View>
    </LinearGradient>);
}

export function PermissionIntro() {
  const { t } = useTheme(); const [req, setReq] = useState<Req | null>(null); const [open, setOpen] = useState(false); const [pick, setPick] = useState(false);
  useEffect(() => { host = (r) => { setPick(false); setReq(r); setOpen(true); }; return () => { host = null; }; }, []);
  const close = (r: IntroResult) => { setOpen(false); req?.resolve(r); };
  if (!req) return null;
  const loc = req.kind === 'location';
  const title = loc ? (req.denied ? 'Məkan icazəsi söndürülüb' : 'Yaxınlıqda kim boşdur?') : (req.denied ? 'Qalereyaya icazə söndürülüb' : 'Şəkil əlavə edək?');
  const text = loc
    ? (req.denied ? 'Ayarlarda məkana icazə versəniz, ən yaxın salonları və bu günün boş vaxtlarını xəritədə göstərərik.' : 'Məkanınızı bilsək, ən yaxın salonları və bu günün boş vaxtlarını xəritədə göstərərik. Yalnız tətbiq açıq olanda istifadə edirik.')
    : (req.denied ? 'Ayarlarda şəkillərə icazə versəniz, profil şəkli seçə bilərsiniz.' : 'Profil şəkliniz üçün qalereyanızdan yalnız seçdiyiniz şəkil istifadə olunur. Başqa şəkillərinizə baxmırıq.');
  const primary = req.denied ? 'Ayarlara keç' : 'Davam et';
  const secondary = loc ? 'Rayonu özüm seçim' : 'İndi yox';
  const go = async () => {
    if (req.denied) { openAppSettings(); close({ result: 'blocked' }); return; }
    if (!loc) AsyncStorage.setItem(PHOTO_KEY, '1').catch(() => {});
    setOpen(false);
    req.resolve({ result: loc ? await ensureLocation() : await ensurePhotos() });
  };
  const no = () => { if (loc) setPick(true); else { AsyncStorage.setItem(PHOTO_KEY, '1').catch(() => {}); close({ result: 'skipped' }); } };
  return (
    <BottomSheet open={open} onClose={() => close({ result: 'skipped' })} radius={24} handle={false} contentStyle={{ padding: 0, paddingBottom: 0 }}>
      {loc ? <MapArt /> : <PhotoArt />}
      <View style={{ paddingTop: 22, paddingHorizontal: 20, paddingBottom: 40 }}>
        <Text style={{ fontFamily: font.x, fontSize: 26, letterSpacing: -0.78, lineHeight: 30, color: t.ink }}>{pick ? 'Rayonu seçin' : title}</Text>
        {pick ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 16 }}>
            {DISTRICTS.map((d) => (
              <Pressable key={d} onPress={() => close({ result: 'skipped', district: d })} accessibilityRole="button" accessibilityLabel={d}
                style={{ height: 38, paddingHorizontal: 16, borderRadius: 999, backgroundColor: t.surface, borderWidth: 1, borderColor: t.line, justifyContent: 'center' }}>
                <Text style={{ fontFamily: font.b, fontSize: 14, color: t.ink }}>{d}</Text>
              </Pressable>))}
          </View>
        ) : (
          <>
            <Text style={{ fontFamily: font.m, fontSize: 14.5, lineHeight: 21, color: t.muted, marginTop: 8 }}>{text}</Text>
            <Button label={primary} onPress={go} style={{ marginTop: 24 }} />
            <Button label={secondary} kind="outline" onPress={no} style={{ marginTop: 12 }} />
          </>
        )}
      </View>
    </BottomSheet>
  );
}
