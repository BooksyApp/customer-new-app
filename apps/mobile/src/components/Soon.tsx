import React from 'react';
import { Linking, Platform, View } from 'react-native';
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
    const url = Platform.OS === 'ios' ? feat?.appStoreUrls.ios : feat?.appStoreUrls.android;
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
