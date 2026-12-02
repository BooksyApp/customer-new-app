"use client";

import { useEffect, useState } from "react";

import { featureSubs, platformFeatures, type Features } from "./features";

/** Live features: null until the first read finishes. */
export function useFeatures(): Features | null {
  const [f, setF] = useState<Features | null>(null);
  useEffect(() => { let live = true; const fn = (x: Features) => live && setF(x); featureSubs.add(fn); void platformFeatures().then(fn); return () => { live = false; featureSubs.delete(fn); }; }, []);
  return f;
}
