"use client";

import { setTimeZone } from "@/actions/log";
import { ErrorText } from "./error-text";
import { useAction } from "./use-action";
import { useDeviceTimeZone } from "./use-device";

const offset = (timeZone: string) =>
  new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "longOffset" })
    .formatToParts(new Date())
    .find((p) => p.type === "timeZoneName")?.value;

/** Shown only when the phone's clock and the app disagree, for example while travelling. */
export function TimeZoneNotice({ timeZone }: { timeZone: string }) {
  const device = useDeviceTimeZone();
  const { pending, error, run } = useAction();
  if (!device || offset(device) === offset(timeZone)) return null;
  const place = (zone: string) => zone.split("/").pop()?.replaceAll("_", " ");
  return (
    <div className="mt-4 bg-lichen/60 px-4 py-2">
      <p>
        Your phone is on {place(device)} time. LIFEFORM is on {place(timeZone)} time.
      </p>
      <button type="button" className="button-quiet" disabled={pending} onClick={() => run(() => setTimeZone(device))}>
        Use {place(device)} time
      </button>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}
