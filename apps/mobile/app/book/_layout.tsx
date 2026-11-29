import React from 'react';
import { Stack } from 'expo-router';
import { useTheme } from '@/theme/ThemeContext';
import { BookingProvider } from '@/lib/booking-state';

export default function BookLayout() {
  const { t } = useTheme();
  return (
    <BookingProvider>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.canvas }, animation: 'slide_from_right', fullScreenGestureEnabled: true }}>
        {/* The booking is made: no swipe back into the flow (the button and Android back go to the Bookings tab). */}
        <Stack.Screen name="success" options={{ gestureEnabled: false, fullScreenGestureEnabled: false }} />
      </Stack>
    </BookingProvider>
  );
}
