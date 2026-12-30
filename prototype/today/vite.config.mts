import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { compile } from "@tailwindcss/node";
import { Scanner } from "@tailwindcss/oxide";
import { defineConfig, type Plugin } from "vite";

const at = (p: string) => fileURLToPath(new URL(p, import.meta.url)), src = at("../../src");
/** The app's own styles, made the way the app makes them. */
const styles: Plugin = {
  name: "app-styles", enforce: "pre",
  async load(id) {
    if (!id.split("?")[0].endsWith("src/app/globals.css")) return;
    const c = await compile(readFileSync(`${src}/app/globals.css`, "utf8"), { base: `${src}/app`, onDependency() {} });
    return c.build(new Scanner({ sources: [{ base: src, pattern: "**/*.tsx", negated: false }] }).scan());
  },
};
/** The preview is served from a folder, so its pictures are found beside the page. */
const beside: Plugin = { name: "beside", apply: "build", enforce: "pre", transform: (code, id) => (id.includes("/src/") && code.includes("`/today/") ? code.replaceAll("`/today/", "`./today/") : undefined) };
export default defineConfig(({ command }) => ({
  plugins: [styles, beside], base: "./", publicDir: command === "serve" ? at("../../public") : false,
  resolve: { alias: { "@/actions/log": at("./stand-ins/log.ts"), "next/link": at("./stand-ins/link.tsx"), "next/navigation": at("./stand-ins/navigation.ts"), "@": src } },
  build: { outDir: "dist", emptyOutDir: true, assetsInlineLimit: 0 },
}));
