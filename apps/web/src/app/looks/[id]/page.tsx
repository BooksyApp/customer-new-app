import { LooksExplore } from "@/components/LooksExplore";

export const metadata = { title: "Görünüş" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <LooksExplore initialId={decodeURIComponent((await params).id)} />;
}
