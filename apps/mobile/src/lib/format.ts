/** Azerbaijan has no DST since 2016: Asia/Baku is UTC+4 all year round. */
const BAKU_OFFSET_MS = 4 * 3600_000;
const bakuDay = (ms: number) => new Date(ms + BAKU_OFFSET_MS).toISOString().slice(0, 10);

/** Salon-local today as YYYY-MM-DD. */
export const bakuToday = () => bakuDay(Date.now());
/** Salon-local tomorrow as YYYY-MM-DD. */
export const bakuTomorrow = () => bakuDay(Date.now() + 86400_000);

/** Money in the artifact style: `35 ₼`, decimal comma. */
export const money = (v: number, currency?: string | null) => `${String(v).replace('.', ',')} ${!currency || currency === 'AZN' ? '₼' : currency}`;
/** Distance in the artifact style: `0,8 km`. */
export const km = (v: number) => `${v.toFixed(1).replace('.', ',')} km`;
/** Duration in the artifact style: `1 saat 30 dəq`. */
export function duration(min: number) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h && m) return `${h} saat ${m} dəq`;
  if (h) return `${h} saat`;
  return `${m} dəq`;
}
/** `2026-11-23T14:30` -> `14:30`. */
export const hhmm = (iso: string) => iso.slice(11, 16);
/** Day label for a salon-local ISO time: `Bu gün`, `Sabah` or `DD.MM`. */
export function dayLabel(iso: string) {
  const d = iso.slice(0, 10);
  if (d === bakuToday()) return 'Bu gün';
  if (d === bakuTomorrow()) return 'Sabah';
  return `${d.slice(8, 10)}.${d.slice(5, 7)}`;
}
/** Salon-local weekday index, Monday = 0. */
export const bakuDow = () => (new Date(Date.now() + BAKU_OFFSET_MS).getUTCDay() + 6) % 7;
/** Salon-local minutes since midnight. */
export const bakuMinutes = () => {
  const d = new Date(Date.now() + BAKU_OFFSET_MS);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
};
const AZ_MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avqust', 'sentyabr', 'oktyabr', 'noyabr', 'dekabr'];
/** `2026-11-12T...` -> `12 noyabr`. */
export const azDate = (iso: string) => `${Number(iso.slice(8, 10))} ${AZ_MONTHS[Number(iso.slice(5, 7)) - 1] ?? ''}`;

/** Social-proof counts ("Bu həftə N rezerv") are shown only from this many real bookings; below it they read as noise. */
export const PROOF_MIN = 10;

/** Street address plus city, without repeating the city when the address already names it. */
export function addressLine(address: string | null | undefined, city: string | null | undefined): string {
  const a = (address ?? '').trim(); const c = (city ?? '').trim();
  const az = (x: string) => x.replace(/,\s*azerbaijan\s*$/i, ', Azərbaycan');
  if (!a) return az(c);
  if (!c || a.toLocaleLowerCase('az').includes(c.toLocaleLowerCase('az'))) return az(a);
  return az(`${a}, ${c}`);
}
