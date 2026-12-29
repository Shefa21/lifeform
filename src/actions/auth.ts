"use server";

import { redirect } from "next/navigation";
import { fail, type Result } from "@/lib/result";
import { emailSchema, passwordSchema, timeZoneSchema } from "@/lib/schemas";
import { getEmailLinkClient, getSupabase, siteUrl } from "@/lib/supabase";

const TOO_MANY = "Too many tries for now. Wait a while, then try again.";
const TRY_AGAIN = "That didn't work. Please try again.";

export async function signIn(email: string, password: string): Promise<Result> {
  const parsed = emailSchema.safeParse(email);
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const supabase = await getSupabase();
  const { error } = await supabase.auth.signInWithPassword({ email: parsed.data, password: String(password) });
  if (error) {
    if (error.code === "email_not_confirmed") return fail("Open the link we emailed you first, then sign in.");
    if (error.code === "invalid_credentials") return fail("That email and password don't match.");
    return fail(error.status === 429 ? TOO_MANY : TRY_AGAIN);
  }
  redirect("/");
}

export async function signUp(email: string, password: string, timeZone: string): Promise<Result> {
  const parsedEmail = emailSchema.safeParse(email);
  if (!parsedEmail.success) return fail(parsedEmail.error.issues[0].message);
  const parsedPassword = passwordSchema.safeParse(password);
  if (!parsedPassword.success) return fail(parsedPassword.error.issues[0].message);
  const zone = timeZoneSchema.safeParse(timeZone);

  const { data, error } = await getEmailLinkClient().auth.signUp({
    email: parsedEmail.data,
    password: parsedPassword.data,
    options: {
      data: { time_zone: zone.success ? zone.data : "UTC" },
      emailRedirectTo: `${siteUrl()}/sign-in?confirmed=1`,
    },
  });
  if (error) {
    if (error.code === "signup_disabled") return fail("New accounts are turned off.");
    if (error.code === "user_already_exists") return fail("There is already an account with that email. Sign in instead.");
    if (error.code === "weak_password") return fail("Choose a stronger password.");
    if (error.code === "email_address_not_authorized") return fail("Emails can't be sent to that address yet.");
    return fail(error.status === 429 ? TOO_MANY : TRY_AGAIN);
  }
  // With email confirmation on there is no session until the link is opened.
  if (data.session) return signIn(parsedEmail.data, parsedPassword.data);
  return { ok: true };
}

export async function signOut() {
  const supabase = await getSupabase();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/sign-in");
}

export async function requestReset(email: string): Promise<Result> {
  const parsed = emailSchema.safeParse(email);
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const { error } = await getEmailLinkClient().auth.resetPasswordForEmail(parsed.data, {
    redirectTo: `${siteUrl()}/reset-password`,
  });
  if (error) return fail(error.status === 429 ? TOO_MANY : "The email couldn't be sent. Please try again.");
  return { ok: true };
}

/** `tokens` come from the emailed link and prove who is asking. */
export async function setNewPassword(
  password: string,
  tokens: { access_token: string; refresh_token: string },
): Promise<Result> {
  const parsed = passwordSchema.safeParse(password);
  if (!parsed.success) return fail(parsed.error.issues[0].message);

  const client = getEmailLinkClient();
  const { error: linkError } = await client.auth.setSession({
    access_token: String(tokens?.access_token),
    refresh_token: String(tokens?.refresh_token),
  });
  if (linkError) return fail("This link has expired. Ask for a new one.");

  const { data, error } = await client.auth.updateUser({ password: parsed.data });
  if (error) {
    if (error.code === "same_password") return fail("That is already your password. Choose a different one.");
    if (error.code === "weak_password") return fail("Choose a stronger password.");
    return fail(TRY_AGAIN);
  }
  // Whoever knew the old password is signed out everywhere.
  await client.auth.signOut({ scope: "global" });
  return signIn(data.user.email ?? "", parsed.data);
}
