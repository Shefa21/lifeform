"use client";

import { useSyncExternalStore } from "react";

const watch = (f: () => void) => {
  addEventListener("online", f);
  addEventListener("offline", f);
  return () => {
    removeEventListener("online", f);
    removeEventListener("offline", f);
  };
};

/** Said only while there is no connection. Writing goes on, and the words are kept. */
export function Offline() {
  const online = useSyncExternalStore(watch, () => navigator.onLine, () => true);
  return <p role="status">{online ? null : "No connection. What you write is kept on this phone until it can be saved."}</p>;
}
