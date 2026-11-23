import { Platform } from 'react-native';
import { PLATFORM_ANDROID, PLATFORM_IOS, PLATFORM_WEB, withPlatform, type ClientPlatform } from '@booqi/shared/api/core';

/** ANDROID_BOO / IOS_BOO on devices, WEB_BOO when running as Expo web. */
export const CLIENT_PLATFORM: ClientPlatform = Platform.OS === 'android' ? PLATFORM_ANDROID : Platform.OS === 'ios' ? PLATFORM_IOS : PLATFORM_WEB;

/** The one place mobile marks raw (non-`request`) API calls: fetch + `X-PLATFORM`. */
export function apiFetch(input: string, init?: RequestInit): Promise<Response> {
  return fetch(input, withPlatform(CLIENT_PLATFORM, init));
}
