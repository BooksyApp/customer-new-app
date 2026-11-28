import React, { useEffect, useState } from 'react';
import { Image, View } from 'react-native';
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
import { ensureCamera, ensureLocation, ensurePhotos, ensurePush, loadNotifications, openAppSettings, type PermResult } from '@/lib/permissions';

/**
 * F53 Məkan icazəsi: our own explanation BEFORE the system prompt (map with free-slot pills), 'Rayonu özüm seçim' for those who decline.
 * Photos get the same sheet language. Both are asked at the point of use, never as a first-launch wall.
 */
export type IntroKind = 'location' | 'photos' | 'camera' | 'push';
export type IntroResult = { result: PermResult | 'skipped'; district?: string };
type Req = { kind: IntroKind; denied: boolean; resolve: (r: IntroResult) => void };

let host: ((r: Req) => void) | null = null;
const PHOTO_KEY = 'booqi.perm.photos.intro.v1';
export const DISTRICTS = ['Nəsimi', 'Yasamal', 'Nərimanov', 'Nizami', 'Səbail', 'Xətai', 'Binəqədi', 'Xəzər', 'Suraxanı', 'Sabunçu', 'Qaradağ', 'Pirallahı'];

/** Shows our sheet first, then the OS prompt. Resolves 'granted' / 'denied' / 'blocked' / 'skipped' (+ the chosen district). */
export async function askWithIntro(kind: IntroKind): Promise<IntroResult> {
  let p: { granted: boolean; canAskAgain: boolean };
  try { if (kind === 'push') { const N = loadNotifications(); p = N ? await N.getPermissionsAsync() : { granted: false, canAskAgain: false }; } else p = kind === 'location' ? await Location.getForegroundPermissionsAsync() : kind === 'camera' ? await ImagePicker.getCameraPermissionsAsync() : await ImagePicker.getMediaLibraryPermissionsAsync(); } catch { p = { granted: false, canAskAgain: true }; }
  if (p.granted) return { result: 'granted' };
  const denied = !p.canAskAgain;
  if (kind === 'photos' && !denied) {
    let seen = false; try { seen = (await AsyncStorage.getItem(PHOTO_KEY)) === '1'; } catch {}
    if (seen) return { result: await ensurePhotos() };
  }
  if (!host) return { result: kind === 'push' ? await ensurePush() : kind === 'location' ? await ensureLocation() : kind === 'camera' ? await ensureCamera() : await ensurePhotos() };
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

const TILES = [require('../../assets/img/p7755209.jpg'), require('../../assets/img/p7510147.jpg'), require('../../assets/img/p3997381.jpg'), require('../../assets/img/p8834025.jpg'), require('../../assets/img/p7755183.jpg'), require('../../assets/img/p7755211.jpg')];

/** F53b photo-tile grid (one tile ticked); F53c: same grid dimmed + lock badge. */
function PhotoArt({ locked }: { locked?: boolean }) {
  const { t } = useTheme();
  return (
    <View style={{ height: 330, backgroundColor: '#efe9df', paddingHorizontal: 20, paddingTop: 36, paddingBottom: 20, justifyContent: 'center' }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {TILES.map((src, i) => {
          const on = !locked && i === 1;
          return (
            <View key={i} style={{ width: '31.5%', height: 118, borderRadius: 20, overflow: 'hidden', opacity: locked ? 0.55 : 1, borderWidth: on ? 3 : 0, borderColor: '#6f52ed' }}>
              <Image source={src} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
              {on ? <View style={{ position: 'absolute', right: 8, top: 8, width: 24, height: 24, borderRadius: 12, backgroundColor: '#6f52ed', alignItems: 'center', justifyContent: 'center' }}><Icon name="check" size={14} color="#fff" /></View> : null}
            </View>);
        })}
      </View>
      {locked ? (
        <View style={{ position: 'absolute', left: '50%', top: '50%', marginLeft: -36, marginTop: -26, width: 72, height: 72, borderRadius: 36, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', boxShadow: '0 18px 34px -16px rgba(60,30,110,.55)' } as any}>
          <Icon name="lock" size={32} color={t.vtext} />
        </View>) : null}
    </View>);
}

/** Push: two notification cards on the sand backdrop (booking reminder, salon reply). */
function PushArt() {
  const { t } = useTheme();
  const card = (top: number, icon: string, title: string, sub: string, left: number) => (
    <View style={{ position: 'absolute', left, right: 24, top, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 18, backgroundColor: '#fff', boxShadow: '0 8px 22px -10px rgba(29,23,48,.35)' } as any}>
      <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: '#6f52ed', alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={20} color="#fff" /></View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: font.b, fontSize: 13.5, color: '#1d1730' }} numberOfLines={1}>{title}</Text>
        <Text style={{ fontFamily: font.m, fontSize: 12.5, color: t.muted }} numberOfLines={1}>{sub}</Text>
      </View>
    </View>);
  return (
    <View style={{ height: 210, backgroundColor: '#efe9df', overflow: 'hidden' }}>
      {card(34, 'bell', 'Sabah 15:00 · Saç kəsimi', 'Salona 2 saat qalıb', 24)}
      {card(114, 'chat', 'Salon sənə cavab yazdı', '«Gəlin, vaxtınız hazırdır»', 48)}
    </View>);
}

/** F53d viewfinder: corner brackets + shutter over a photo. */
function CameraArt() {
  const c = (pos: object, borders: object) => <View style={{ position: 'absolute', width: 30, height: 30, borderColor: '#fff', borderWidth: 3, borderRadius: 6, ...pos, ...borders }} />;
  return (
    <View style={{ height: 330, backgroundColor: '#1d1730', overflow: 'hidden' }}>
      <Image source={TILES[0]} style={{ position: 'absolute', width: '100%', height: '100%' }} resizeMode="cover" />
      {c({ left: 30, top: 60 }, { borderRightWidth: 0, borderBottomWidth: 0 })}
      {c({ right: 30, top: 60 }, { borderLeftWidth: 0, borderBottomWidth: 0 })}
      {c({ left: 30, bottom: 80 }, { borderRightWidth: 0, borderTopWidth: 0 })}
      {c({ right: 30, bottom: 80 }, { borderLeftWidth: 0, borderTopWidth: 0 })}
      <View style={{ position: 'absolute', left: '50%', bottom: 16, marginLeft: -28, width: 56, height: 56, borderRadius: 28, borderWidth: 4, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: '#fff' }} />
      </View>
    </View>);
}

export function PermissionIntro() {
  const { t } = useTheme(); const [req, setReq] = useState<Req | null>(null); const [open, setOpen] = useState(false); const [pick, setPick] = useState(false);
  useEffect(() => { host = (r) => { setPick(false); setReq(r); setOpen(true); }; return () => { host = null; }; }, []);
  const close = (r: IntroResult) => { setOpen(false); req?.resolve(r); };
  if (!req) return null;
  const loc = req.kind === 'location'; const cam = req.kind === 'camera'; const push = req.kind === 'push';
  const title = push ? (req.denied ? 'Bildirişlər söndürülüb' : 'Rezervini qaçırma')
    : loc ? (req.denied ? 'Məkan icazəsi söndürülüb' : 'Yaxınlıqda kim boşdur?')
    : cam ? (req.denied ? 'Kameraya giriş bağlıdır' : 'İndicə şəkil çək')
    : (req.denied ? 'Şəkillərə giriş bağlıdır' : 'Şəkillərin hazır olsun');
  const text = push ? (req.denied ? 'Rezerv xatırlatmalarını və salonun mesajlarını almaq üçün bildirişləri Ayarlarda aça bilərsən.' : 'Rezervin təsdiqlənəndə, vaxtına az qalanda və salon sənə yazanda dərhal xəbər tuturuq. İstədiyin vaxt Ayarlardan söndürə bilərsən.')
    : loc
    ? (req.denied ? 'Ayarlarda məkana icazə versəniz, ən yaxın salonları və bu günün boş vaxtlarını xəritədə göstərərik.' : 'Məkanınızı bilsək, ən yaxın salonları və bu günün boş vaxtlarını xəritədə göstərərik. Yalnız tətbiq açıq olanda istifadə edirik.')
    : cam ? (req.denied ? 'Şəkil çəkmək üçün icazəni Ayarlarda aça bilərsən. İstəmirsənsə, qalereyadan da seçə bilərsən.' : 'Rəyin və ya profilin üçün şəkli birbaşa çək. Kameranı yalnız çəkəndə işlədirik.')
    : (req.denied ? 'Şəkil əlavə etmək üçün icazəni Ayarlarda aça bilərsən. İstəmirsənsə, şəkilsiz də davam edə bilərsən.' : 'Profil şəklin və rəy şəkillərin üçün. Yalnız seçdiyin şəkilləri görürük, qalereyana toxunmuruq. İcazə verməsən, şəkilsiz davam edə bilərsən.');
  const hint = req.denied && !loc ? (push ? 'Ayarlar → booqi → Bildirişlər' : cam ? 'Ayarlar → booqi → Kamera' : 'Ayarlar → booqi → Şəkillər') : null;
  const primary = req.denied ? 'Ayarlara keç' : (loc ? 'Davam et' : 'İcazə ver');
  const secondary = push ? 'İndi yox' : loc ? 'Rayonu özüm seçim' : cam ? 'Qalereyadan seç' : (req.denied ? 'Fotosuz davam et' : 'İndi yox');
  const go = async () => {
    if (req.denied) { openAppSettings(); close({ result: 'blocked' }); return; }
    if (req.kind === 'photos') AsyncStorage.setItem(PHOTO_KEY, '1').catch(() => {});
    setOpen(false);
    req.resolve({ result: push ? await ensurePush() : loc ? await ensureLocation() : cam ? await ensureCamera() : await ensurePhotos() });
  };
  // camera: 'skipped' means "use the gallery instead" (caller falls back to pickPhoto)
  const no = () => { if (loc) setPick(true); else { if (req.kind === 'photos') AsyncStorage.setItem(PHOTO_KEY, '1').catch(() => {}); close({ result: 'skipped' }); } };
  return (
    <BottomSheet open={open} onClose={() => close({ result: 'skipped' })} radius={24} handle={false} contentStyle={{ padding: 0, paddingBottom: 0 }}>
      {push ? <PushArt /> : loc ? <MapArt /> : cam ? <CameraArt /> : <PhotoArt locked={req.denied} />}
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
            {hint ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 14, backgroundColor: '#f3f0fd' }}>
                <Icon name="info" size={18} color={t.vtext} />
                <Text style={{ fontFamily: font.b, fontSize: 13, color: t.vtext }}>{hint}</Text>
              </View>) : null}
            <Button label={primary} onPress={go} style={{ marginTop: 24 }} />
            <Button label={secondary} kind="outline" onPress={no} style={{ marginTop: 12 }} />
          </>
        )}
      </View>
    </BottomSheet>
  );
}
