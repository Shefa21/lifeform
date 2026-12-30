"use client";

import { useEffect } from "react";

/** After saving: bring the new entry into view, and forget the address so that a reload doesn't play it again. */
export function SetDown() {
  useEffect(() => {
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.querySelector("[data-new]")?.scrollIntoView({ block: "center", behavior: still ? "auto" : "smooth" });
    const url = new URL(location.href);
    if (!url.searchParams.has("new")) return;
    url.searchParams.delete("new");
    window.history.replaceState(null, "", url);
  }, []);
  return null;
}
