import { LooksView } from "@/components/LooksView";
import { api, type PublicSalon } from "@/lib/api";
import { mockLooks } from "@/lib/mocks";

export const dynamic = "force-dynamic";
export const metadata = { title: "Görünüşlər" };

export default async function Looks() {
  // MOCK: needs backend GET /api/public/looks — until then looks are derived from real salons, only with NEXT_PUBLIC_USE_MOCKS.
  const salons = await api.salons().catch(() => [] as PublicSalon[]);
  return <LooksView looks={mockLooks(salons)} />;
}
