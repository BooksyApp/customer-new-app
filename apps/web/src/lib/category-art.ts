/** The category photos the site has (public/art/cat-*.webp), picked by what a category is called (EN key, slug or label). */
const ART: [RegExp, string][] = [
  [/hair-removal|epil/i, ""], [/hair|saç|sac/i, "hair"], [/nail|dırnaq/i, "nails"], [/barber|bərbər/i, "barber"],
  [/brow|lash|kirpik|qaş/i, "lashes"], [/make|makiyaj/i, "makeup"], [/spa|wellness|sağlamlıq|massage|masaj/i, "spa"],
  [/skin|kosmet|facial/i, "facial"],
];
export const catArt = (key: string): string => ART.find(([re]) => re.test(key))?.[1] ?? "";
