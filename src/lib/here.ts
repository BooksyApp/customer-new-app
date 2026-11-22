"use client";

/**
 * Where the customer is, asked for once.
 *
 * Twenty cards each calling geolocation is twenty permission prompts on some browsers and
 * a flat refusal on others, so the answer is held here and every card reads it.
 *
 * Nothing asks on its own any more. Chrome will show a prompt for a call made during page
 * load; Safari will not — it wants a user gesture, so an automatic call there is dropped
 * without a prompt and the distance never appears. A button asks, which works everywhere.
 */
export type Point = { latitude: number; longitude: number };

export type Status = "idle" | "asking" | "ready" | "denied";

let here: Point | null = null;
let status: Status = "idle";
const listeners = new Set<() => void>();

function announce() {
  listeners.forEach((fn) => fn());
}

export function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function position(): Point | null {
  return here;
}

export function locationStatus(): Status {
  return status;
}

/** Remembered across pages, so the question is asked once per browser, not once per visit. */
const REMEMBERED = "booqi.location.allowed";

export function askForLocation() {
  // "denied" is included: the suggestions call this on every keystroke, and re-asking a
  // browser that has already refused is either ignored or, worse, a second prompt.
  if (status !== "idle") return;
  if (typeof navigator === "undefined" || !navigator.geolocation) {
    status = "denied";
    announce();
    return;
  }

  status = "asking";
  announce();
  navigator.geolocation.getCurrentPosition(
    (fix) => {
      here = { latitude: fix.coords.latitude, longitude: fix.coords.longitude };
      status = "ready";
      try {
        localStorage.setItem(REMEMBERED, "1");
      } catch {
        // Private browsing. The question just gets asked again next time.
      }
      announce();
    },
    () => {
      status = "denied";
      announce();
    },
    // A rough fix is enough for "1.2 km"; a precise one costs battery and time.
    { enableHighAccuracy: false, timeout: 8000, maximumAge: 600000 }
  );
}

/**
 * Ask again without a click, but only for somebody who has already said yes once.
 *
 * A browser that has granted the permission answers straight away with no prompt, so
 * there is nothing to interrupt. Somebody who has never answered is left alone until they
 * press the button.
 */
export function resumeLocation() {
  if (status !== "idle") return;
  try {
    if (localStorage.getItem(REMEMBERED) === "1") askForLocation();
  } catch {
    // No storage, no resume.
  }
}
