/** Dial codes offered next to a phone field, and the helpers around them. */
export const COUNTRIES = [
  { region: "PL", dial: "+48", name: "Poland" },
  { region: "AZ", dial: "+994", name: "Azerbaijan" },
  { region: "GB", dial: "+44", name: "United Kingdom" },
  { region: "DE", dial: "+49", name: "Germany" },
  { region: "UA", dial: "+380", name: "Ukraine" },
  { region: "TR", dial: "+90", name: "Turkey" },
  { region: "RU", dial: "+7", name: "Russia" },
  { region: "US", dial: "+1", name: "United States" },
];

const CURRENCY_REGION: Record<string, string> = { AZN: "AZ", PLN: "PL", GBP: "GB", EUR: "DE", UAH: "UA", TRY: "TR", RUB: "RU", USD: "US" };

/**
 * The dial code to preselect: the salon's own country (from its currency) first — a customer
 * with a Russian-language browser booking a Baku salon is local, not in Russia — then the
 * browser's region, falling back to Poland.
 */
export function defaultDial(salonCurrency?: string | null) {
  const own = salonCurrency ? CURRENCY_REGION[salonCurrency.toUpperCase()] : undefined;
  const fromSalon = own ? COUNTRIES.find((c) => c.region === own)?.dial : undefined;
  if (fromSalon) return fromSalon;
  try {
    const region = new Intl.Locale(navigator.language).maximize().region;
    return COUNTRIES.find((c) => c.region === region)?.dial ?? "+48";
  } catch {
    return "+48";
  }
}

/** The digits of a national number, without trunk zeros; null when it is not a plausible phone. */
export function nationalDigits(raw: string): string | null {
  const digits = raw.replace(/\D/g, "");
  if (digits.length < 6 || digits.length > 12) return null;
  return digits.replace(/^0+/, "");
}
