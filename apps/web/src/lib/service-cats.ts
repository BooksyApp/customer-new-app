import type { PublicSalon } from "./api";
import { salonCategories } from "@/lib/salon-categories";

/** The category names the mobile app uses. A salon belongs to one when its own services (or name) mention a keyword — the business-type string ("Hair salon") alone is not enough for Saç. */
export type ServiceCat = { id: string; label: string; kw: string[]; /** business types that are this category by definition */ types?: string[] };
export const SERVICE_CATS: ServiceCat[] = [
  { id: "sac", label: "Saç", kw: ["saç", "sac", "hair", "kəsim", "fön", "boya", "keratin", "ombre", "balayaj", "bərkitmə"] },
  { id: "dirnaq", label: "Dırnaq", kw: ["dırnaq", "dirnaq", "nail", "manikür", "manikur", "pedikür", "pedikur", "gel lak", "gel-lak"], types: ["Nail salon"] },
  { id: "kirpik", label: "Kirpik", kw: ["kirpik", "lash"], types: ["Brows & lashes"] },
  { id: "barber", label: "Barber", kw: ["barber", "bərbər", "saqqal", "fade"], types: ["Barbershop"] },
  { id: "qas", label: "Qaş", kw: ["qaş", "qas", "brow"], types: ["Brows & lashes"] },
  { id: "makiyaj", label: "Makiyaj", kw: ["makiyaj", "makeup", "make-up"], types: ["Makeup"] },
  { id: "spa", label: "Spa və masaj", kw: ["spa", "masaj", "massage", "hamam", "wellness"], types: ["Massage", "Spa & wellness"] },
  { id: "uz", label: "Üz bakımı", kw: ["üz bakım", "uz bakim", "facial", "kosmetolog", "peeling", "üz təmiz", "cleansing"], types: ["Skin care"] },
];
const lower = (s: string) => s.toLocaleLowerCase("az");
export const catById = (v: string): ServiceCat | undefined => { const k = lower(v); return SERVICE_CATS.find((c) => c.id === k || lower(c.label) === k); };
/** Label for a `cat=` value; an old API business-type value (`Hair salon`) is shown as is. */
export const catLabelOf = (v: string) => catById(v)?.label ?? v;
const hay = (s: PublicSalon) => lower(`${s.name} ${(s.topServices ?? []).join(" ")} ${s.matchedService?.name ?? ""}`);
export function salonInCat(s: PublicSalon, v: string): boolean {
  const c = catById(v);
  const own = salonCategories(s).map(lower); // any of the salon's categories counts
  if (!c) return own.includes(lower(v)); // old links with the API business type
  if (c.types?.some((t) => own.includes(lower(t)))) return true;
  const h = hay(s); return c.kw.some((w) => h.includes(w));
}
