import { Tabs } from "@/components/tabs";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col px-5 md:flex-col-reverse md:justify-end">
      <main className="flex flex-1 flex-col pt-[max(1.25rem,env(safe-area-inset-top))] md:flex-none md:pb-16">{children}</main>
      <Tabs />
    </div>
  );
}
