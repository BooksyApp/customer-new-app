import { Suspense } from "react";

import { SearchView } from "@/components/SearchView";

export const metadata = { title: "Axtar" };
export default function Search() {
  return <Suspense><SearchView /></Suspense>;
}
