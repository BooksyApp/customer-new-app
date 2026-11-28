import { ApiError } from "./api";

/**
 * A readable reason for a failed booking call (mirrors apps/mobile bookingErrorText): specific Azerbaijani text for the
 * known server messages, the server's own short sentence when it is one, else `fallback`. Never a silent failure.
 */
export function bookingErrorText(e: unknown, fallback: string): string {
  if (!(e instanceof ApiError)) return fallback;
  const m = String(e.message ?? "").trim();
  const ask = /please answer:\s*(.+)$/i.exec(m);
  if (ask) return `«${ask[1].trim()}» sualına cavab verin.`;
  if (/already booked|no longer|not available|taken/i.test(m)) return "Bu vaxt artıq tutulub. Başqa vaxt seçin.";
  if (/multi-service visit cannot be moved/i.test(m)) return "Bu rezerv çox xidmətli ziyarətin hissəsidir. Bütün ziyarətin vaxtını dəyişin.";
  if (/cannot be moved/i.test(m)) return "Bu rezervin vaxtını dəyişmək olmur. Ləğv edib yenisini yarada bilərsiniz.";
  if (/cannot book online|booked online|onlayn rezerv/i.test(m)) return "Bu salonda onlayn rezerv hazırda mümkün deyil.";
  if (/in the past/i.test(m)) return "Keçmiş vaxta rezerv etmək olmur.";
  if (e.status >= 400 && e.status < 500 && m.includes(" ") && m.length <= 160 && !/^HTTP \d+/.test(m) && !/^[{<]/.test(m)) return m;
  return fallback;
}
