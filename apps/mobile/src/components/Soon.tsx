import React from 'react';
import { Linking, Modal, Platform, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Button } from '@/components/ui';
import { Redirect } from 'expo-router';
import Constants from 'expo-constants';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from '@/components/Text';
import { EmptyState } from '@/components/EmptyState';
import { useTheme } from '@/theme/ThemeContext';
import { useI18n } from '@/i18n';
import { font } from '@/theme/tokens';
import * as A from '@/lib/api-account';

/** The ONE placeholder: soft card + "Tezliklə" badge + one line. Only for justified cases (maintenance, closed sign-up route); everything else is hidden. */
export function SoonCard({ icon = 'spark', title, text, badge, cta, onCta }: { icon?: string; title: string; text?: string; badge?: string; cta?: string; onCta?: () => void }) {
  const { t } = useTheme(); const { t: tr } = useI18n();
  return (
    <View testID="soon-card" style={{ alignItems: 'center' }}>
      <View style={{ marginTop: 24, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 999, backgroundColor: t.vsoft }}><Text style={{ fontFamily: font.x, fontSize: 12, color: t.vtext }}>{badge ?? tr('acSoonBadge')}</Text></View>
      <EmptyState icon={icon} title={title} text={text} cta={cta} onCta={onCta} />
    </View>
  );
}

/** Route guard: while the admin switch is off the screen is never shown, a deep link lands on `to`. */
export function FlagGate({ flag, to = '/', children }: { flag: string; to?: string; children: React.ReactNode }) {
  const feat = A.useFeatures();
  if (!feat) return null;
  if (!feat.flag(flag)) return <Redirect href={to as any} />;
  return <>{children}</>;
}

const older = (a: string, b: string) => { const x = a.split('.').map(Number); const y = b.split('.').map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) < (y[i] || 0); } return false; };

/** Full-screen maintenance and hard update gates (appMaintenance, minAppVersion). Mandatory placeholders: the whole app is blocked. */
export function PlatformGate({ children }: { children: React.ReactNode }) {
  const { t } = useTheme(); const { t: tr } = useI18n(); const feat = A.useFeatures();
  const ver = Constants.expoConfig?.version ?? '';
  const needUpdate = !!feat && !!feat.minAppVersion && !!ver && older(ver, feat.minAppVersion);
  if (feat?.appMaintenance || needUpdate) {
    const url = Platform.OS === 'ios' ? feat?.appStoreUrls.customerIos : (feat?.appStoreUrls.customerAndroidOptin || feat?.appStoreUrls.customerAndroid);
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: t.canvas, justifyContent: 'center' }}>
        <SoonCard icon={needUpdate ? 'spark' : 'gear'} title={needUpdate ? tr('acUpdateTitle') : tr('acMaintTitle')} text={needUpdate ? tr('acUpdateText') : feat?.appMaintenanceMessage || tr('acMaintText')}
          cta={needUpdate && url ? tr('acUpdateCta') : undefined} onCta={() => { if (url) Linking.openURL(url).catch(() => {}); }} badge={needUpdate ? undefined : tr('acMaintBadge')} />
      </SafeAreaView>
    );
  }
  return <>{children}</>;
}

/** Admin announcement banner: shown only when the text is non-empty. */
export function Announcement() {
  const { t } = useTheme(); const feat = A.useFeatures();
  if (!feat?.announcement) return null;
  return (
    <View testID="announcement" accessibilityRole="alert" style={{ marginTop: 10, padding: 12, borderRadius: 14, backgroundColor: t.vsoft }}>
      <Text style={{ fontFamily: font.b, fontSize: 13.5, lineHeight: 19, color: t.vtext }}>{feat.announcement}</Text>
    </View>
  );
}

const NUDGE_KEY = 'booqi.updateNudge.v1';
/** Once per launch: "Sonra" (or a failed storage read) keeps the dialog closed until the next start. */
let nudgeHandled = false;

/** Soft "new version available" dialog: latestAppVersion is newer than this build and the build is not below minAppVersion (the forced gate above). "Sonra" snoozes that version for 24 h. Never blocks. */
export function UpdateNudge() {
  const { t } = useTheme(); const { t: tr } = useI18n(); const feat = A.useFeatures();
  const ver = Constants.expoConfig?.version ?? '';
  const latest = feat?.latestAppVersion ?? '';
  const eligible = !nudgeHandled && !!ver && !!latest && older(ver, latest) && !(feat?.minAppVersion && older(ver, feat.minAppVersion));
  const [show, setShow] = React.useState(false);
  React.useEffect(() => {
    if (!eligible) { setShow(false); return; }
    let live = true;
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(NUDGE_KEY);
        const s = raw ? (JSON.parse(raw) as { version?: string; until?: number }) : null;
        if (s?.version === latest && typeof s.until === 'number' && Date.now() < s.until) { nudgeHandled = true; return; }
        if (live) setShow(true);
      } catch { nudgeHandled = true; }
    })();
    return () => { live = false; };
  }, [eligible, latest]);
  if (!show || !eligible) return null;
  const later = () => { nudgeHandled = true; setShow(false); AsyncStorage.setItem(NUDGE_KEY, JSON.stringify({ version: latest, until: Date.now() + 24 * 3600_000 })).catch(() => {}); };
  const url = Platform.OS === 'ios' ? feat?.appStoreUrls.customerIos : (feat?.appStoreUrls.customerAndroidOptin || feat?.appStoreUrls.customerAndroid);
  const update = () => { nudgeHandled = true; setShow(false); if (url) Linking.openURL(url).catch(() => {}); };
  return (
    <Modal transparent animationType="fade" visible statusBarTranslucent onRequestClose={later}>
      <View testID="update-nudge" style={{ flex: 1, backgroundColor: 'rgba(20,17,29,.5)', alignItems: 'center', justifyContent: 'center', padding: 28 }}>
        <View accessibilityViewIsModal style={{ width: '100%', maxWidth: 340, borderRadius: 24, padding: 22, backgroundColor: t.surface }}>
          <Text style={{ fontFamily: font.b, fontSize: 18, lineHeight: 24, color: t.ink, textAlign: 'center' }}>{tr('acNewTitle')}</Text>
          <Text style={{ fontFamily: font.r, fontSize: 14.5, lineHeight: 21, color: t.muted, textAlign: 'center', marginTop: 8 }}>{tr('acNewText').replace('{v}', latest)}</Text>
          <Button label={tr('acUpdateCta')} onPress={update} style={{ alignSelf: 'stretch', marginTop: 18 }} />
          <Button label={tr('acNewLater')} kind="soft" onPress={later} style={{ alignSelf: 'stretch', marginTop: 8 }} />
        </View>
      </View>
    </Modal>
  );
}
