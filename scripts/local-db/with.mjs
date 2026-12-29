// Runs a command against the throwaway server instead of the project in .env.local.
import { spawnSync } from "node:child_process";
import { publishable, secret } from "./keys.mjs";
const env = { ...process.env, SUPABASE_URL: "http://127.0.0.1:54320", SUPABASE_PUBLISHABLE_KEY: publishable, TEST_SUPABASE_SECRET_KEY: secret, SITE_URL: "http://localhost:3100", SAMPLE_EMAIL: "", SAMPLE_PASSWORD: "" };
process.exit(spawnSync(process.argv.slice(2).join(" "), { env, stdio: "inherit", shell: true }).status ?? 1);
