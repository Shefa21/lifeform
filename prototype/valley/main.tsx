import { createRoot } from "react-dom/client";
import { _roots, advance } from "@react-three/fiber";
import Valley, { type Tier } from "../../src/world/Valley";

// #high, #medium or #low fixes the quality, for testing
const fixed = ["high", "medium", "low"].find((t) => t === location.hash.slice(1)) as Tier | undefined;
// Let the first words paint before the heavy work starts
requestAnimationFrame(() => setTimeout(() => createRoot(document.getElementById("root")!).render(<Valley base="./world/" tier={fixed} onReady={() => document.getElementById("wait")?.remove()} onTier={(t) => { document.documentElement.dataset.tier = t; }} />), 30));

// For testing: draws n frames back to back and waits for the graphics chip each time. Works even in a hidden tab
Object.assign(window, {
  stage: () => _roots.get(document.querySelector("canvas")!)!.store.getState(),
  bench(n = 40) {
    const gl = document.querySelector("canvas")!.getContext("webgl2")!, px = new Uint8Array(4), t: number[] = [];
    for (let i = 0; i < n; i++) { const a = performance.now(); advance(a); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); t.push(performance.now() - a); }
    t.splice(0, 5); t.sort((a, b) => a - b);
    return { ms: +t[t.length >> 1].toFixed(1), slowest: +t[Math.floor(t.length * 0.95)].toFixed(1), canvas: gl.drawingBufferWidth + "x" + gl.drawingBufferHeight, tier: document.documentElement.dataset.tier };
  },
});
