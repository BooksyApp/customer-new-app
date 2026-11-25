import React, { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts, PlusJakartaSans_400Regular, PlusJakartaSans_500Medium, PlusJakartaSans_600SemiBold, PlusJakartaSans_700Bold, PlusJakartaSans_800ExtraBold } from '@expo-google-fonts/plus-jakarta-sans';
import { ThemeProvider, useTheme } from '@/theme/ThemeContext';
import { I18nProvider } from '@/i18n';
import { loadSession } from '@/lib/session';
import { PermissionIntro } from '@/components/PermissionIntro';
import { Opening } from '@/components/Opening';
import { useRefLinks } from '@/lib/ref-links';

SplashScreen.preventAutoHideAsync().catch(() => {});

function Shell() {
  const { t } = useTheme();
  useRefLinks();
  return (
    <>
      <StatusBar style={t.dark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.canvas }, animation: 'slide_from_right', gestureEnabled: true, fullScreenGestureEnabled: true, animationDuration: 260 }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="story" options={{ presentation: 'transparentModal', animation: 'fade', gestureEnabled: false, contentStyle: { backgroundColor: 'transparent' } }} />
        <Stack.Screen name="auth" options={{ presentation: 'modal', animation: 'slide_from_bottom', gestureDirection: 'vertical' }} />
      </Stack>
      <PermissionIntro />
      <Opening />
    </>
  );
}
export default function Root() {
  const [ok] = useFonts({ PlusJakartaSans_400Regular, PlusJakartaSans_500Medium, PlusJakartaSans_600SemiBold, PlusJakartaSans_700Bold, PlusJakartaSans_800ExtraBold });
  useEffect(() => { loadSession().finally(() => {}); }, []);
  useEffect(() => { if (ok) SplashScreen.hideAsync().catch(() => {}); }, [ok]);
  if (!ok) return null;
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider><I18nProvider><Shell /></I18nProvider></ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
