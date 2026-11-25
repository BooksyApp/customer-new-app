import { Alert, Linking, Platform } from 'react-native';
import * as Location from 'expo-location';
import * as ImagePicker from 'expo-image-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type PermResult = 'granted' | 'denied' | 'blocked';
const INTRO_KEY = 'booqi.perm.intro.v1';

export const openAppSettings = () => Linking.openSettings().catch(() => {});

const norm = (p: { granted: boolean; canAskAgain: boolean }): PermResult => (p.granted ? 'granted' : p.canAskAgain ? 'denied' : 'blocked');

export async function ensureLocation(): Promise<PermResult> {
  if (Platform.OS === 'web') return 'granted';
  try {
    let p = await Location.getForegroundPermissionsAsync();
    if (!p.granted && p.canAskAgain) p = await Location.requestForegroundPermissionsAsync();
    return norm(p);
  } catch { return 'denied'; }
}

export async function ensurePhotos(): Promise<PermResult> {
  if (Platform.OS === 'web') return 'granted';
  try {
    let p = await ImagePicker.getMediaLibraryPermissionsAsync();
    if (!p.granted && p.canAskAgain) p = await ImagePicker.requestMediaLibraryPermissionsAsync();
    return norm(p);
  } catch { return 'denied'; }
}

export async function ensureCamera(): Promise<PermResult> {
  if (Platform.OS === 'web') return 'granted';
  try {
    let p = await ImagePicker.getCameraPermissionsAsync();
    if (!p.granted && p.canAskAgain) p = await ImagePicker.requestCameraPermissionsAsync();
    return norm(p);
  } catch { return 'denied'; }
}

/** Shows the "Ayarlara keç" prompt when the OS will not ask again. */
export function askOpenSettings(title: string, text: string) {
  Alert.alert(title, text, [{ text: 'Ləğv et', style: 'cancel' }, { text: 'Ayarlara keç', onPress: openAppSettings }]);
}

export const introSeen = async () => { try { return (await AsyncStorage.getItem(INTRO_KEY)) === '1'; } catch { return true; } };
export const markIntroSeen = () => AsyncStorage.setItem(INTRO_KEY, '1').catch(() => {});
