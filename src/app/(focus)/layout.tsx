export default function FocusLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col px-5 pt-[max(1.25rem,env(safe-area-inset-top))] md:block md:min-h-0 md:py-12">
      {children}
    </main>
  );
}
