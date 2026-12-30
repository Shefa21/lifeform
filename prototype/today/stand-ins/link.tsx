import type { AnchorHTMLAttributes } from "react";

export default function Link({ href, prefetch, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; prefetch?: boolean }) {
  void prefetch;
  return <a href={href} {...rest} onClick={(e) => { e.preventDefault(); dispatchEvent(new CustomEvent("go", { detail: href })); }} />;
}
