"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { signIn } from "@/actions/auth";
import { ErrorText } from "@/components/error-text";
import { useAction } from "@/components/use-action";

export function SignInForm({ confirmed }: { confirmed: boolean }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const { pending, error, run } = useAction();

  // A confirmation link arrives with a session in the address. It isn't needed, so remove it.
  useEffect(() => {
    if (window.location.hash) window.history.replaceState(null, "", window.location.pathname);
  }, []);

  return (
    <form
      method="post"
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => signIn(email, password));
      }}
    >
      {confirmed ? <p>Your email is confirmed. Sign in to start.</p> : null}
      <div>
        <label className="label" htmlFor="email">Email</label>
        <input id="email" name="email" type="email" autoComplete="email" required className="field" value={email} onChange={(e) => setEmail(e.target.value)} />
      </div>
      <div>
        <label className="label" htmlFor="password">Password</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required className="field" value={password} onChange={(e) => setPassword(e.target.value)} />
      </div>
      <ErrorText>{error}</ErrorText>
      <button type="submit" className="button-main" disabled={pending}>{pending ? "Signing in…" : "Sign in"}</button>
      <div className="flex flex-wrap justify-between gap-x-6">
        <Link href="/forgot-password" className="button-quiet">Forgot password</Link>
        <Link href="/sign-up" className="button-quiet">Create an account</Link>
      </div>
    </form>
  );
}
