import { z } from "zod";
import { PLACE_IDS } from "@/world/town";
import { isDate, isTimeZone } from "./dates";
import { MAX_MINUTES } from "./minutes";

const date = z.string().refine(isDate, "Choose a valid date.");
const optionalText = (max: number, message: string) =>
  z.string().trim().max(max, message).transform((v) => (v === "" ? null : v));

export const activitySchema = z.object({
  id: z.uuid(),
  local_date: date,
  text: z.string().trim().min(1, "Write what you did.").max(300, "Keep it under 300 characters. The rest can go in a note."),
  category_id: z.uuid("Choose a category."),
  minutes: z
    .int("Minutes must be a whole number.")
    .min(1, "Minutes must be at least 1, or leave it empty.")
    .max(MAX_MINUTES, "A day has 1440 minutes.")
    .nullable(),
  goal_id: z.uuid().nullable(),
  note: optionalText(5000, "Keep the note under 5000 characters."),
});
export type ActivityInput = z.input<typeof activitySchema>;

export const goalStatuses = ["active", "paused", "finished", "let_go"] as const;
export type GoalStatus = (typeof goalStatuses)[number];
export const goalStatusLabels: Record<GoalStatus, string> = {
  active: "Active",
  paused: "Paused",
  finished: "Finished",
  let_go: "Let go",
};

export const goalSchema = z.object({
  id: z.uuid(),
  name: z.string().trim().min(1, "Give the goal a name.").max(120, "Keep the name under 120 characters."),
  starting_point: z.string().trim().min(1, "Write where you are now.").max(1000, "Keep the starting point under 1000 characters."),
  target: optionalText(1000, "Keep the target under 1000 characters."),
  target_date: date.nullable(),
  status: z.enum(goalStatuses),
});
export type GoalInput = z.input<typeof goalSchema>;

export const categoryNameSchema = z.string().trim().min(1, "Give the category a name.").max(40, "Keep the name under 40 characters.");
export const idSchema = z.uuid();

/** One change for a month, chosen at the end of the Wrapped before it. */
export const monthChangeSchema = z.object({ category_id: idSchema, direction: z.enum(["more", "less"]) });
export type MonthChange = z.infer<typeof monthChangeSchema>;

export const categoryWorldSchema = z.object({
  place: z.enum(PLACE_IDS).nullable(),
  kind: z.enum(["more", "less", "notice"]),
  weekly_target: z.int("Minutes must be a whole number.").min(1, "The target must be at least 1 minute, or empty.").max(10080, "A week has 10080 minutes.").nullable(),
});
export type CategoryWorld = z.input<typeof categoryWorldSchema>;
export const timeZoneSchema = z.string().max(64).refine(isTimeZone, "Choose a time zone from the list.");

export const emailSchema = z.string().trim().pipe(z.email("Enter your email address."));
export const passwordSchema = z.string().min(8, "Use at least 8 characters.").max(72, "Use at most 72 characters.");
