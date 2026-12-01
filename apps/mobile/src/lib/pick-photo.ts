import { Platform } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { askOpenSettings, ensureCamera, ensurePhotos } from '@/lib/permissions';

/**
 * The one place that opens the photo library or the camera. Returns a FormData part `{ uri, name, type }` or null when cancelled/refused.
 *
 * Library: the system picker (PHPicker / Android photo picker) needs no permission, so it opens straight away; only when the OS refuses it
 * do we ask for library access once and retry. Camera: OS prompt on first use (requestCameraPermissionsAsync), then open; never asks for
 * the library first. Refused for good -> native "Ayarlara keç" alert.
 * No in-app sheet in front of the OS prompt: that sheet is a RN <Modal> at the root and iOS silently drops it above a fullScreenModal
 * route (the business app's "Kamera" did nothing on the first tap because of exactly that). OS prompts and Alert always show.
 */
export type PickSource = 'library' | 'camera';
const OPTS: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.85, allowsEditing: true, aspect: [1, 1] };

const off = (source: PickSource) => source === 'camera'
  ? askOpenSettings('Kameraya icazə verilməyib', 'Şəkil çəkmək üçün Ayarlarda kameraya icazə verin.')
  : askOpenSettings('Şəkillərə icazə verilməyib', 'Şəkil seçmək üçün Ayarlarda şəkillərə icazə verin.');

export async function pickPhoto(source: PickSource = 'library'): Promise<any | 'unsupported' | null> {
  let r: ImagePicker.ImagePickerResult;
  if (source === 'camera') {
    const p = Platform.OS === 'web' ? 'granted' : await ensureCamera();
    if (p !== 'granted') { if (p === 'blocked') off('camera'); return null; }
    r = await ImagePicker.launchCameraAsync(OPTS);
  } else {
    try { r = await ImagePicker.launchImageLibraryAsync(OPTS); }
    catch {
      const p = await ensurePhotos();
      if (p !== 'granted') { if (p === 'blocked') off('library'); return null; }
      try { r = await ImagePicker.launchImageLibraryAsync(OPTS); } catch { off('library'); return null; }
    }
  }
  const a = r.canceled ? null : r.assets?.[0];
  if (!a) return null;
  const png = (a.mimeType ?? '').includes('png');
  return { uri: a.uri, name: png ? 'photo.png' : 'photo.jpg', type: png ? 'image/png' : 'image/jpeg' };
}
