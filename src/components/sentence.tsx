import type { ReactNode } from "react";
import { isBangla, sizeFor } from "@/lib/today";

/** Something people wrote or named, as large as its length allows. `among`: how many stand on the page. */
export function Sentence({ text, among, as: Tag = "span", className = "", children }: { text: string; among: number; as?: "span" | "h1"; className?: string; children?: ReactNode }) {
  return (
    <Tag className={`say sentence ${className}`} lang={isBangla(text) ? "bn" : undefined} style={{ "--fit": sizeFor(text, among) } as React.CSSProperties}>
      {text}
      {children}
    </Tag>
  );
}
