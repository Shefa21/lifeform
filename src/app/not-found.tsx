import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-xl space-y-4 px-5 pt-16">
      <h1 className="say text-[3.2rem]">Nothing here</h1>
      <p>It may have been deleted.</p>
      <Link href="/" className="button-quiet">
        Go to Today
      </Link>
    </main>
  );
}
