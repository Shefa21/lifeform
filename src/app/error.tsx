"use client";

export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <main className="mx-auto max-w-xl space-y-4 px-5 pt-16">
      <h1 className="say text-[3.2rem]">This page didn&apos;t load</h1>
      <p>Your activities are safe. Check your connection and try again.</p>
      <button type="button" className="button-main" onClick={() => retry()}>
        Try again
      </button>
    </main>
  );
}
