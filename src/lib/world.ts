import { z } from "zod";
import { PLACE_IDS } from "@/world/town";

const count = z.int().min(0);
/** What `world_data` returns. Anything unexpected stops here instead of drawing something untrue. */
export const worldSchema = z.object({
  entries: z.array(z.object({ id: z.string(), date: z.string(), text: z.string(), minutes: count.nullable(), categoryId: z.string(), goal: z.string().nullable(), goalId: z.string().nullable().optional(), piece: count.nullable() })),
  categories: z.array(z.object({ id: z.string(), name: z.string(), place: z.enum(PLACE_IDS).nullable(), kind: z.enum(["more", "less", "notice"]), weeklyTarget: count.nullable() })),
  reach: z.partialRecord(z.enum(PLACE_IDS), count),
  fog: z.array(z.object({ name: z.string(), minutes: count, withoutMinutes: count, weeklyTarget: count.nullable() })),
});
export type WorldData = z.infer<typeof worldSchema>;
