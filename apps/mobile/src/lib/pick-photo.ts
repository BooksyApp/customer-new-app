import * as ImagePicker from 'expo-image-picker';
import { askWithIntro } from '@/components/PermissionIntro';

/** Native: our own sheet first (F53 sibling), then the OS prompt. Returns a FormData part `{ uri, name, type }` or null when cancelled/declined.
 *  The system picker (PHPicker / UIImagePickerController) needs no library permission on iOS, so a 'denied' answer still opens it; only 'blocked' goes to Ayarlar. */
export async function pickPhoto(): Promise<any | 'unsupported' | null> {
  const a0 = await askWithIntro('photos');
  if (a0.result === 'blocked') return null;
  if (a0.result === 'skipped') return null;
  const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.85, allowsEditing: true, aspect: [1, 1] });
  const a = r.canceled ? null : r.assets?.[0];
  if (!a) return null;
  const png = (a.mimeType ?? '').includes('png');
  return { uri: a.uri, name: png ? 'photo.png' : 'photo.jpg', type: png ? 'image/png' : 'image/jpeg' };
}
