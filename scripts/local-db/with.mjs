// Runs a command against the throwaway server instead of the project in .env.local. The World is on there; WORLD_READY=0 turns it off, as on the live app.
import { spawnSync } from "node:child_process";
import { publishable, secret } from "./keys.mjs";
const env = { ...process.env, SUPABASE_URL: "http://127.0.0.1:54320", SUPABASE_PUBLISHABLE_KEY: publishable, TEST_SUPABASE_SECRET_KEY: secret, SITE_URL: "http://localhost:3100", WORLD_READY: process.env.WORLD_READY ?? "1", SAMPLE_EMAIL: "", SAMPLE_PASSWORD: "" };
process.exit(spawnSync(process.argv.slice(2).join(" "), { env, stdio: "inherit", shell: true }).status ?? 1);
