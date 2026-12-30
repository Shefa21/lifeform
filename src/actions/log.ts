"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { dayPath, isDate, localDate } from "@/lib/dates";
import { fail, SIGNED_OUT, type Result } from "@/lib/result";
import {
  activitySchema,
  categoryNameSchema,
  categoryWorldSchema,
  goalSchema,
  idSchema,
  monthChangeSchema,
  timeZoneSchema,
  type ActivityInput,
  type CategoryWorld,
  type GoalInput,
  type MonthChange,
} from "@/lib/schemas";
import { getSupabase, getUser } from "@/lib/supabase";
import { WORLD_READY } from "@/lib/world-ready";

type DbError = { code?: string; message: string };

const FOREIGN_KEY = "23503";
const UNIQUE = "23505";

function saveFailed(what: string, error: DbError): Result {
  console.error(`${what} failed: ${error.code ?? "network"}`);
  return fail("That didn't save. What you typed is still here. Please try again.");
}

/** Drops every page the phone has kept, so lists and totals are never stale. */
const refresh = () => revalidatePath("/", "layout");

async function signedIn() {
  return (await getUser()) ? await getSupabase() : null;
}

/** The id is made on the phone, so saving the same form twice never makes two activities. */
export async function saveActivity(input: ActivityInput, isNew: boolean): Promise<Result> {
  const parsed = activitySchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const supabase = await signedIn();
  if (!supabase) return fail(SIGNED_OUT);

  const { data: profile, error: profileError } = await supabase.from("profiles").select("time_zone").single();
  if (profileError) return saveFailed("Load time zone", profileError);
  const today = localDate(new Date(), profile.time_zone);
  if (parsed.data.local_date > today) return fail("That day hasn't happened yet.");

  const { id, ...fields } = parsed.data;
  const { data, error } = isNew
    ? await supabase.from("activities").upsert({ id, ...fields }).select("id")
    : await supabase.from("activities").update(fields).eq("id", id).select("id");
  if (error?.code === FOREIGN_KEY) return fail("That category or goal was deleted. Choose another one.");
  if (error) return saveFailed("Save activity", error);
  if (data.length === 0) return fail("This activity was deleted, so it can't be changed.");
  refresh();
  redirect(dayPath(parsed.data.local_date, today, isNew ? id : undefined));
}

export async function deleteActivity(id: string, backTo: string): Promise<Result> {
  if (!idSchema.safeParse(id).success) return fail("That activity doesn't exist.");
  const supabase = await signedIn();
  if (!supabase) return fail(SIGNED_OUT);
  const { error } = await supabase.from("activities").delete().eq("id", id);
  if (error) return fail("That didn't delete. Please try again.");
  refresh();
  redirect(isDate(backTo) ? `/?d=${backTo}` : "/");
}

export async function saveGoal(input: GoalInput, isNew: boolean): Promise<Result> {
  const parsed = goalSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const supabase = await signedIn();
  if (!supabase) return fail(SIGNED_OUT);

  const { id, ...fields } = parsed.data;
  const { data, error } = isNew
    ? await supabase.from("goals").upsert({ id, ...fields }).select("id")
    : await supabase.from("goals").update(fields).eq("id", id).select("id");
  if (error) return saveFailed("Save goal", error);
  if (data.length === 0) return fail("This goal was deleted, so it can't be changed.");
  refresh();
  redirect(`/goals/${id}`);
}

export async function deleteGoal(id: string): Promise<Result> {
  if (!idSchema.safeParse(id).success) return fail("That goal doesn't exist.");
  const supabase = await signedIn();
  if (!supabase) return fail(SIGNED_OUT);
  const { error } = await supabase.from("goals").delete().eq("id", id);
  if (error?.code === FOREIGN_KEY) return fail("This goal has activities, so it can't be deleted. You can let it go instead.");
  if (error) return fail("That didn't delete. Please try again.");
  refresh();
  redirect("/goals");
}

/** Adds a category, or renames one when given its id. */
export async function saveCategory(name: string, id: string | null): Promise<Result> {
  const parsed = categoryNameSchema.safeParse(name);
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  if (id !== null && !idSchema.safeParse(id).success) return fail("That category doesn't exist.");
  const supabase = await signedIn();
  if (!supabase) return fail(SIGNED_OUT);

  const { data, error } = id
    ? await supabase.from("categories").update({ name: parsed.data }).eq("id", id).select("id")
    : await supabase.from("categories").insert({ name: parsed.data }).select("id");
  if (error?.code === UNIQUE) return fail("You already have a category with that name. It may be hidden.");
  if (error) return saveFailed("Save category", error);
  if (data.length === 0) return fail("That category was deleted.");
  refresh();
  return { ok: true };
}

/** Where a category builds, and which way the user wants it to go. Entries keep every spot they were ever given. */
export async function setCategoryWorld(id: string, input: CategoryWorld): Promise<Result> {
  const parsed = categoryWorldSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  if (!idSchema.safeParse(id).success) return fail("That category doesn't exist.");
  const supabase = await signedIn();
  if (!supabase) return fail(SIGNED_OUT);
  const { data, error } = await supabase.from("categories").update(parsed.data).eq("id", id).select("id");
  if (error) return saveFailed("Save place", error);
  if (data.length === 0) return fail("That category was deleted.");
  refresh();
  redirect("/settings/categories");
}

/** The one change for a month. Null takes it back. */
export async function saveMonthChange(month: string, input: MonthChange | null): Promise<Result> {
  const parsed = monthChangeSchema.nullable().safeParse(input);
  if (!WORLD_READY || !parsed.success || !isDate(month) || !month.endsWith("-01")) return fail("That choice isn't possible.");
  const user = await getUser();
  if (!user) return fail(SIGNED_OUT);
  const supabase = await getSupabase();
  const { error } = parsed.data
    ? await supabase.from("month_changes").upsert({ user_id: user.id, month, ...parsed.data })
    : await supabase.from("month_changes").delete().eq("month", month);
  if (error?.code === FOREIGN_KEY) return fail("That category was deleted. Choose another one.");
  if (error) return fail("That didn't save. Your choice is still here. Please try again.");
  refresh();
  return { ok: true };
}

export async function setWorldOn(on: boolean): Promise<Result> {
  const user = await getUser();
  if (!user) return fail(SIGNED_OUT);
  const supabase = await getSupabase();
  const { error } = await supabase.from("profiles").update({ world_enabled: Boolean(on) }).eq("user_id", user.id);
  if (error) return fail("That didn't save. Please try again.");
  refresh();
  return { ok: true };
}

export async function setCategoryHidden(id: string, hidden: boolean): Promise<Result> {
  if (!idSchema.safeParse(id).success) return fail("That category doesn't exist.");
  const supabase = await signedIn();
  if (!supabase) return fail(SIGNED_OUT);
  const { error } = await supabase.from("categories").update({ hidden: Boolean(hidden) }).eq("id", id);
  if (error) return fail("That didn't save. Please try again.");
  refresh();
  return { ok: true };
}

export async function deleteCategory(id: string): Promise<Result> {
  if (!idSchema.safeParse(id).success) return fail("That category doesn't exist.");
  const supabase = await signedIn();
  if (!supabase) return fail(SIGNED_OUT);
  const { error } = await supabase.from("categories").delete().eq("id", id);
  if (error?.code === FOREIGN_KEY) return fail("This category has activities, so it can't be deleted. You can hide it instead.");
  if (error) return fail("That didn't delete. Please try again.");
  refresh();
  return { ok: true };
}

export async function setTimeZone(timeZone: string): Promise<Result> {
  const parsed = timeZoneSchema.safeParse(timeZone);
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const user = await getUser();
  if (!user) return fail(SIGNED_OUT);
  const supabase = await getSupabase();
  const { error } = await supabase.from("profiles").update({ time_zone: parsed.data }).eq("user_id", user.id);
  if (error) return fail("That didn't save. Please try again.");
  refresh();
  return { ok: true };
}
