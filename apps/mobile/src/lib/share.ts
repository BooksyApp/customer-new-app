import { Platform, Share } from 'react-native';

/** Copy on web; on native (no clipboard module in the app yet) the share sheet carries the text. Returns true when it copied. */
export async function copyText(text: string): Promise<boolean> {
  if (Platform.OS === 'web') { try { await navigator.clipboard.writeText(text); return true; } catch { return false; } }
  await Share.share({ message: text }).catch(() => {});
  return false;
}
export const shareText = (message: string, title?: string) => Share.share({ message, title }).catch(() => {});
/** A receipt arrives as HTML. Web opens it in a tab; native shares its plain text through the share sheet. */
export function openReceipt(html: string, title: string) {
  if (Platform.OS === 'web') { window.open(URL.createObjectURL(new Blob([html], { type: 'text/html' })), '_blank'); return; }
  const text = html.replace(/<style[\s\S]*?<\/style>/gi, '').replace(/<\/(p|div|tr|h\d|li)>/gi, '\n').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
  Share.share({ title, message: text }).catch(() => {});
}
