import React from 'react';
import { Stack } from 'expo-router';
import { useTheme } from '@/theme/ThemeContext';
import { BookingProvider } from '@/lib/booking-state';

export default function BookLayout() {
  const { t } = useTheme();
  return (
    <BookingProvider>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.canvas }, animation: 'slide_from_right', fullScreenGestureEnabled: true }} />
    </BookingProvider>
  );
}
