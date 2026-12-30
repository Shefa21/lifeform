import { mkdirSync, writeFileSync } from "node:fs";
import { defineConfig, type Plugin } from "vite";

/** Only while developing: the page can hand over a finished picture, and it is kept in public/today. */
const keep: Plugin = {
  name: "keep-pictures", apply: "serve",
  configureServer(server) {
    server.middlewares.use("/keep", (req, res) => {
      const name = /^\/([a-z0-9-]+\.webp)$/.exec(req.url ?? "")?.[1], parts: Buffer[] = [];
      if (req.method !== "POST" || !name) { res.statusCode = 400; return void res.end(); }
      req.on("data", (d: Buffer) => parts.push(d)).on("end", () => { mkdirSync("public/today", { recursive: true }); writeFileSync(`public/today/${name}`, Buffer.concat(parts)); res.end("ok"); });
    });
  },
};
export default defineConfig({ plugins: [keep], base: "./", publicDir: "../../public", build: { outDir: "dist", emptyOutDir: true, chunkSizeWarningLimit: 2000 } });
