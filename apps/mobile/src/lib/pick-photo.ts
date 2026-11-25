import * as ImagePicker from 'expo-image-picker';
import { askOpenSettings, ensurePhotos } from './permissions';

/** Native: asks for gallery access at the point of use, returns a FormData part `{ uri, name, type }` or null when cancelled/denied. */
export async function pickPhoto(): Promise<any | 'unsupported' | null> {
  const perm = await ensurePhotos();
  if (perm !== 'granted') {
    if (perm === 'blocked') askOpenSettings('Qalereyaya icazə lazımdır', 'Şəkil seçmək üçün Ayarlarda booqi üçün şəkillərə icazə verin.');
    return null;
  }
  const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.85, allowsEditing: true, aspect: [1, 1] });
  const a = r.canceled ? null : r.assets?.[0];
  if (!a) return null;
  const png = (a.mimeType ?? '').includes('png');
  return { uri: a.uri, name: png ? 'photo.png' : 'photo.jpg', type: png ? 'image/png' : 'image/jpeg' };
}
