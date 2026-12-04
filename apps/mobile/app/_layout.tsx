import React, { useEffect } from 'react';
import { Stack, router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts, PlusJakartaSans_400Regular, PlusJakartaSans_500Medium, PlusJakartaSans_600SemiBold, PlusJakartaSans_700Bold, PlusJakartaSans_800ExtraBold } from '@expo-google-fonts/plus-jakarta-sans';
import { ThemeProvider, useTheme } from '@/theme/ThemeContext';
import { I18nProvider } from '@/i18n';
import { loadSession, onSession } from '@/lib/session';
import { askPushOnce, loadNotifications, registerIfGranted, routeOf } from '@/lib/push';
import { PermissionIntro } from '@/components/PermissionIntro';
import { ModerationHost } from '@/components/ModerationSheet';
import { Opening } from '@/components/Opening';
import { useRefLinks } from '@/lib/ref-links';
import { PlatformGate, UpdateNudge } from '@/components/Soon';
import { invalidate, topicsOfPush } from '@/lib/live';

SplashScreen.preventAutoHideAsync().catch(() => {});

function usePush() {
  useEffect(() => {
    const N = loadNotifications();
    if (!N) return;
    try { N.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }) }); } catch { return; }
    type Resp = { notification: { request: { content: { data?: unknown } } } } | null;
    const go = (r: Resp) => { if (r) { const d = r.notification.request.content.data; invalidate(...topicsOfPush(d)); router.push(routeOf(d) as never); } };
    // Cold start from a tap: give the navigator a moment to mount.
    const cold = setTimeout(() => { try { go(N.getLastNotificationResponse()); } catch { /* ignore */ } }, 400);
    const sub = N.addNotificationResponseReceivedListener(go);
    // A push while the app is open (the salon confirmed, moved or cancelled a visit; a new message): the screens showing it reload now.
    let got: { remove: () => void } | null = null;
    try { got = N.addNotificationReceivedListener((n: { request: { content: { data?: unknown } } }) => invalidate(...topicsOfPush(n.request.content.data))); } catch { got = null; }
    // Signed-in app start registers silently when allowed; a fresh sign-in (guest -> user in this run) asks once, after the auth screen closes.
    let first = true; let prev: string | null = null; let askTimer: ReturnType<typeof setTimeout> | undefined;
    const off = onSession((s) => {
      const key = s?.email || null;
      if (key) {
        if (!first && !prev) askTimer = setTimeout(() => { void askPushOnce(key); }, 1500);
        else void registerIfGranted(key);
      }
      prev = key; first = false;
    });
    return () => { clearTimeout(cold); clearTimeout(askTimer); sub.remove(); got?.remove(); off(); };
  }, []);
}

function Shell() {
  const { t } = useTheme();
  useRefLinks();
  usePush();
  return (
    <>
      <StatusBar style={t.dark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.canvas }, animation: 'slide_from_right', gestureEnabled: true, fullScreenGestureEnabled: true, animationDuration: 260 }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="story" options={{ presentation: 'fullScreenModal', animation: 'fade', gestureEnabled: false, contentStyle: { backgroundColor: '#000' } }} />
        <Stack.Screen name="auth" options={{ presentation: 'modal', animation: 'slide_from_bottom', gestureDirection: 'vertical' }} />
      </Stack>
      <PermissionIntro />
      <ModerationHost />
      <Opening />
      <UpdateNudge />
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
        <ThemeProvider><I18nProvider><PlatformGate><Shell /></PlatformGate></I18nProvider></ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
