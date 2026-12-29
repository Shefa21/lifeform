"use client";

import { useSyncExternalStore } from "react";

const noSubscription = () => () => {};

/** False on the server and during the first paint, then true. */
export const useReady = () => useSyncExternalStore(noSubscription, () => true, () => false);

export const useDeviceTimeZone = () =>
  useSyncExternalStore(
    noSubscription,
    () => Intl.DateTimeFormat().resolvedOptions().timeZone,
    () => null,
  );
