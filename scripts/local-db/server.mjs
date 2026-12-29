// A throwaway Supabase on this computer: real Postgres in memory, sign-in, and the project's own migrations.
// Nothing is kept when it stops, and it never talks to the live project. Development only.
//   npm install --prefix scripts/local-db     (once)
//   node scripts/local-db/server.mjs
//   node scripts/local-db/with.mjs npm run test:db
// Extra pages for testing: /_mail (emails that would have been sent), /_sql, and
// /_mode?kind=down|slow|lost-reply|ok&match=<part of the address> to fake a bad connection.
import http from "node:http"; import { createHmac } from "node:crypto"; import fs from "node:fs";
import { App, ConsoleEmailDriver } from "@supabase/lite"; import { createPgliteConnection } from "@supabase/lite/pglite";
import { fileURLToPath } from "node:url";
import { publishable, secret } from "./keys.mjs";
const migrations = process.argv[2] ?? fileURLToPath(new URL("../../supabase/migrations", import.meta.url)), port = process.argv[3] ?? "54320";
const sign = "local-throwaway-signing-key-0123456789-abcdefgh";
const b = (x) => Buffer.from(JSON.stringify(x)).toString("base64url");
const head = b({ alg: "HS256", typ: "JWT" }) + "." + b({ role: "service_role", iss: "supabase", iat: 1700000000, exp: 4000000000 });
const jwt = head + "." + createHmac("sha256", sign).update(head).digest("base64url");
const ROLES = `do \$\$ begin
  if not exists (select 1 from pg_roles where rolname='anon') then create role anon nologin noinherit; end if;
  if not exists (select 1 from pg_roles where rolname='authenticated') then create role authenticated nologin noinherit; end if;
  if not exists (select 1 from pg_roles where rolname='service_role') then create role service_role nologin noinherit bypassrls; end if;
end \$\$;
grant usage on schema public to anon, authenticated, service_role;
-- the hosted default: new tables are open until a migration closes them
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
grant usage on schema auth to anon, authenticated, service_role;
grant execute on all functions in schema auth to anon, authenticated, service_role;
`;
const mail = []; const call = (url, init) => app.fetch(new Request(url, init));
const connection = await createPgliteConnection({});
const app = new App({ connection,
  api: { port: +port, max_rows: 1000, external_url: `http://127.0.0.1:${port}` },
  auth: { enabled: true, site_url: "http://localhost:3100", additional_redirect_urls: ["http://localhost:3100/**"], jwt_secret: sign, jwt_expiry: 3600, enable_signup: true, minimum_password_length: 8, publishable_key: publishable, secret_key: secret, email: { enable_signup: true, enable_confirmations: true, max_frequency: "1s" } },
  options: { drivers: { email: new ConsoleEmailDriver({ logger: { info: (m) => mail.push(String(m)) } }) } } });
await app.init(); await app.ensureSystemSchema(); await connection.driver.exec(ROLES);
for (const f of fs.readdirSync(migrations).filter((f) => f.endsWith(".sql")).sort()) { await connection.driver.exec(fs.readFileSync(migrations + "/" + f, "utf8")); console.log("applied", f); }
for (const key of [publishable, secret]) await (await call(`http://127.0.0.1:${port}/rest/v1/profiles?select=*`, { headers: { apikey: key, authorization: "Bearer " + (key === secret ? jwt : key) } })).text();
// The server opens all permissions on its first request. Put back exactly what the migrations say.
for (const f of fs.readdirSync(migrations).filter((f) => f.endsWith(".sql")).sort()) for (const m of fs.readFileSync(migrations + "/" + f, "utf8").replace(/--.*$/gm, "").matchAll(/^(?:revoke|grant)\b[^;]*;/gim)) await connection.driver.exec(m[0]);
const sql = (q, p = []) => connection.driver.query(q, p);
let mode = { kind: "ok", match: "", ms: 0 };
async function handle(method, url, headers, body) {
  if (headers.apikey === secret) headers.authorization = "Bearer " + jwt;
  const admin = url.match(/^\/auth\/v1\/admin\/users(?:\/([0-9a-f-]+))?/);
  if (admin && headers.apikey === secret) {
    if (method === "POST") {
      const u = JSON.parse(body); const h = { apikey: publishable, "content-type": "application/json" };
      const r = await call(`http://127.0.0.1:${port}/auth/v1/signup`, { method: "POST", headers: h, body: JSON.stringify({ email: u.email, password: u.password, data: u.user_metadata }) });
      const out = await r.json(); if (!r.ok) return Response.json(out, { status: r.status });
      await sql("update auth.users set email_confirmed_at = now() where email = $1", [u.email]);
      return Response.json(out.user ?? out);
    }
    if (method === "GET") { const [u] = (await sql("select id, email from auth.users where id = $1", [admin[1]])).rows; return u ? Response.json(u) : Response.json({ code: 404, error_code: "user_not_found", msg: "User not found" }, { status: 404 }); }
    if (method === "PUT") { const u = JSON.parse(body); if (u.app_metadata) await sql("update auth.users set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || $2::jsonb where id = $1", [admin[1], JSON.stringify(u.app_metadata)]); return Response.json({ id: admin[1] }); }
    if (method === "DELETE") { await sql("delete from auth.users where id = $1", [admin[1]]); return Response.json({}); }
  }
  return call(`http://127.0.0.1:${port}${url}`, { method, headers, body: method === "GET" || method === "HEAD" ? undefined : body });
}
http.createServer((req, res) => {
  const chunks = []; req.on("data", (c) => chunks.push(c)); req.on("end", async () => {
    const u = new URL(req.url, "http://x"), body = Buffer.concat(chunks).toString("utf8");
    try {
      if (u.pathname === "/_mode") { mode = { kind: u.searchParams.get("kind") ?? "ok", match: u.searchParams.get("match") ?? "", ms: +(u.searchParams.get("ms") ?? 0) }; return res.end(JSON.stringify(mode)); }
      if (u.pathname === "/_mail") return res.end(JSON.stringify(mail));
      if (u.pathname === "/_sql") { const r = await sql(body); return res.end(JSON.stringify(r.rows)); }
      const hit = mode.kind !== "ok" && (req.method + " " + req.url).includes(mode.match);
      if (hit && mode.kind === "down") return res.destroy();
      if (hit && mode.kind === "slow") await new Promise((r) => setTimeout(r, mode.ms));
      const h = {}; for (const [k, v] of Object.entries(req.headers)) if (!["host", "connection", "content-length", "accept-encoding", "transfer-encoding"].includes(k)) h[k] = String(v);
      const r = await handle(req.method, req.url, h, body);
      if (hit && mode.kind === "lost-reply") return res.destroy(); // it saved, but the answer never came back
      const out = Buffer.from(await r.arrayBuffer()); const rh = Object.fromEntries(r.headers); delete rh["content-encoding"]; delete rh["transfer-encoding"]; rh["content-length"] = out.length;
      if (r.status === 204 || r.status === 304) delete rh["content-length"];
      res.writeHead(r.status, rh); res.end(out);
    } catch (e) { console.error(req.method, req.url, e.message); if (!res.headersSent) res.writeHead(500); res.end(JSON.stringify({ message: String(e.message) })); }
  });
}).listen(+port, "127.0.0.1", () => console.log("ready", port));
