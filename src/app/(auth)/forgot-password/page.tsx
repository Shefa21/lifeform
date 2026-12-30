"use client";

import Link from "next/link";
import { useState } from "react";
import { requestReset } from "@/actions/auth";
import { ErrorText } from "@/components/error-text";
import { useAction } from "@/components/use-action";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const { pending, error, run } = useAction();

  if (sent) {
    return (
      <div className="space-y-4">
        <h1 className="say text-[3.2rem]">Check your email</h1>
        <p>If {email} has an account, a link to choose a new password is on its way. It works once, for one hour.</p>
        <Link href="/sign-in" className="button-quiet">Back to sign in</Link>
      </div>
    );
  }

  return (
    <form
      method="post"
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => requestReset(email), () => setSent(true));
      }}
    >
      <h1 className="say text-[3.2rem]">Forgot password</h1>
      <p>We&apos;ll email you a link to choose a new one.</p>
      <div>
        <label className="label" htmlFor="email">Email</label>
        <input id="email" name="email" type="email" autoComplete="email" required className="field" value={email} onChange={(e) => setEmail(e.target.value)} />
      </div>
      <ErrorText>{error}</ErrorText>
      <button type="submit" className="button-main" disabled={pending}>{pending ? "Sending…" : "Send the link"}</button>
      <div><Link href="/sign-in" className="button-quiet">Back to sign in</Link></div>
    </form>
  );
}
