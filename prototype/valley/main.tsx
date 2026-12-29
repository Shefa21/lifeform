import { createRoot } from "react-dom/client";
import Valley from "../../src/world/Valley";

// Let the first words paint before the heavy work starts
requestAnimationFrame(() => setTimeout(() => createRoot(document.getElementById("root")!).render(<Valley onReady={() => document.getElementById("wait")?.remove()} />), 30));
