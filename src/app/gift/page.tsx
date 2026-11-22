import { Suspense } from "react";

import { GiftView } from "@/components/GiftView";

export const metadata = { title: "Hədiyyə kartı" };
export default function Gift() { return <Suspense><GiftView /></Suspense>; }
