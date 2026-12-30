import Link from "next/link";
import { must } from "@/lib/must";
import { requireUser } from "@/lib/supabase";
import { newPieceText } from "@/world/town";

/** One quiet line after saving: what the entry became, and the way to it. Loads no 3D. */
export async function NewPiece({ id, categoryId, thisMonth }: { id: string; categoryId: string; thisMonth: boolean }) {
  const { supabase } = await requireUser();
  const [category] = must(await supabase.from("categories").select("name, place, kind").eq("id", categoryId));
  if (!category) return null;
  return (
    <div role="status" className="mt-4 flex items-center justify-between gap-4 bg-lichen/60 px-4 py-2">
      <p className="min-w-0 break-words">{newPieceText(category, thisMonth)}</p>
      <Link href={`/world?new=${id}`} className="button-quiet shrink-0">See it</Link>
    </div>
  );
}
