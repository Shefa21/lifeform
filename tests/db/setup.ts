import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

try {
  process.loadEnvFile(".env.local");
} catch {
  // Falls through to the check below.
}
const url = process.env.SUPABASE_URL;
const publishable = process.env.SUPABASE_PUBLISHABLE_KEY;
const secret = process.env.TEST_SUPABASE_SECRET_KEY;
if (!url || !publishable || !secret) throw new Error("Database tests need the keys in .env.local. See .env.example.");

const host = new URL(url).hostname;
const isLocal = host === "localhost" || host === "127.0.0.1";
if (!isLocal && Date.now() >= Date.parse("2026-12-31T18:00:00Z")) {
  throw new Error("This project now holds real data. Run database tests on a separate database.");
}

const options = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(url, secret, options);

export const visitor = () => createClient(url, publishable, options);

export type TestUser = { id: string; db: SupabaseClient; category: (name: string) => string };

const created: string[] = [];

/** A throwaway account. Only accounts made here are ever deleted. */
export async function createUser(timeZone = "Asia/Dhaka"): Promise<TestUser> {
  const email = `test-${randomUUID()}@example.com`;
  const password = randomUUID();
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { time_zone: timeZone } });
  if (error) throw error;
  created.push(data.user.id);
  const db = visitor();
  const signedIn = await db.auth.signInWithPassword({ email, password });
  if (signedIn.error) throw signedIn.error;
  const categories = await db.from("categories").select("id, name");
  if (categories.error) throw categories.error;
  const ids = new Map(categories.data.map((c) => [c.name, c.id as string]));
  return { id: data.user.id, db, category: (name) => ids.get(name)! };
}

export async function deleteUsers() {
  for (const id of created.splice(0)) {
    const { error } = await admin.auth.admin.deleteUser(id);
    if (error) throw error;
  }
}
