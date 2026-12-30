import type { Metadata } from "next";
import Link from "next/link";
import { ExportButton, SignOutButton, TimeZoneSelect, WorldSwitch } from "@/components/settings-controls";
import { requireUser } from "@/lib/supabase";
import { WORLD_READY } from "@/lib/world-ready";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const { id, email, timeZone, worldOn } = await requireUser();
  const zones = [...new Set([timeZone, "UTC", ...Intl.supportedValuesOf("timeZone")])].sort();
  return (
    <div className="pb-12">
      <h1>Settings</h1>
      <p className="hint break-words">{email}</p>
      <div className="mt-6 space-y-9">
        <Link href="/settings/categories" className="block hover:text-white">
          <span className="say block text-[2.1rem]">Categories</span>
          <span className="mt-1.5 block">Rename, hide or add{worldOn ? ", and choose what they build" : ""}</span>
        </Link>
        {WORLD_READY ? <WorldSwitch on={worldOn} /> : null}
        <TimeZoneSelect timeZone={timeZone} zones={zones} />
        <ExportButton timeZone={timeZone} />
        <SignOutButton userId={id} />
      </div>
    </div>
  );
}
