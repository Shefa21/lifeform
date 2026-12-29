import type { Metadata } from "next";
import Link from "next/link";
import { ExportButton, SignOutButton, TimeZoneSelect, WorldSwitch } from "@/components/settings-controls";
import { requireUser } from "@/lib/supabase";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const { id, email, timeZone, worldOn } = await requireUser();
  const zones = [...new Set([timeZone, "UTC", ...Intl.supportedValuesOf("timeZone")])].sort();
  return (
    <div className="pb-8">
      <h1>Settings</h1>
      <p className="hint break-words">{email}</p>
      <div className="mt-5 divide-y divide-lichen border-y border-lichen *:py-4">
        <div>
          <Link href="/settings/categories" className="button-quiet">Categories</Link>
        </div>
        <WorldSwitch on={worldOn} />
        <TimeZoneSelect timeZone={timeZone} zones={zones} />
        <ExportButton timeZone={timeZone} />
        <SignOutButton userId={id} />
      </div>
    </div>
  );
}
