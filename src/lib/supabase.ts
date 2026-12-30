import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { supabaseEnv } from "./supabase-env";
import { WORLD_READY } from "./world-ready";

// Server only: the browser never talks to Supabase directly.

/** Acts as the signed-in user, so Row Level Security applies to everything. */
export async function getSupabase() {
  const store = await cookies();
  const { url, key } = supabaseEnv();
  return createServerClient(url, key, {
    cookies: {
      getAll: () => store.getAll(),
      setAll(list) {
        try {
          list.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          // Server Components cannot set cookies. The proxy refreshes the session.
        }
      },
    },
  });
}

/**
 * For emailed links only. The implicit flow puts the session in the link itself, so a
 * reset asked for in the home-screen app still works when the email opens another browser.
 */
export function getEmailLinkClient() {
  const { url, key } = supabaseEnv();
  return createClient(url, key, {
    auth: { flowType: "implicit", persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

export const getUser = cache(async () => {
  const supabase = await getSupabase();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims) return null;
  // Only the admin key can set app_metadata. The sample account uses it to open every Wrapped early.
  return { id: claims.sub, email: String(claims.email ?? ""), preview: claims.app_metadata?.preview === true };
});

/** For pages: the signed-in user with their settings, or off to sign-in. */
export const requireUser = cache(async () => {
  const user = await getUser();
  if (!user) redirect("/sign-in");
  const supabase = await getSupabase();
  const { data, error } = await supabase.from("profiles").select("time_zone, world_enabled").maybeSingle();
  if (error) throw new Error(`Could not load the profile: ${error.message}`);
  // The account was deleted but its cookie is still around.
  if (!data) redirect("/sign-in");
  return { ...user, timeZone: data.time_zone as string, worldOn: WORLD_READY && (data.world_enabled as boolean), supabase };
});

export function siteUrl() {
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/$/, "");
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return vercel ? `https://${vercel}` : "http://localhost:3000";
}
