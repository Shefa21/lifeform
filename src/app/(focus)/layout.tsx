import { localHour } from "@/lib/dates";
import { requireUser } from "@/lib/supabase";
import { hourOf } from "@/lib/today";

/** Forms: only the water, so that nothing competes with what is being written. */
export default async function FocusLayout({ children }: { children: React.ReactNode }) {
  const { timeZone } = await requireUser();
  return (
    <main data-hour={hourOf(localHour(new Date(), timeZone))} className="mx-auto flex min-h-dvh w-full max-w-184 flex-col px-5 pt-[max(1rem,env(safe-area-inset-top))] md:block md:min-h-0 md:py-12">
      {children}
    </main>
  );
}
