import React from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AuthForm } from '@/components/AuthForm';
import { SoonCard } from '@/components/Soon';
import { useFeatures } from '@/lib/api-account';
import { useTheme } from '@/theme/ThemeContext';
import { useI18n } from '@/i18n';

/** Sign-up is closed by the admin: the entry points are hidden; someone who lands here (old link) sees one honest placeholder. */
export default function S() {
  const { t } = useTheme(); const { t: tr } = useI18n(); const feat = useFeatures();
  if (!feat) return <View style={{ flex: 1, backgroundColor: t.canvas }} />;
  if (!feat.customerSignupsOpen) return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.canvas, justifyContent: 'center' }}>
      <SoonCard icon="user" title={tr('acSignupClosed')} text={tr('acSignupClosedS')} cta={tr('signIn')} onCta={() => router.replace('/auth' as any)} />
    </SafeAreaView>
  );
  return <AuthForm mode="signup" />;
}
