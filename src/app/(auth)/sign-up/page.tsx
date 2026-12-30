"use client";

import Link from "next/link";
import { useState } from "react";
import { signUp } from "@/actions/auth";
import { ErrorText } from "@/components/error-text";
import { useAction } from "@/components/use-action";

export default function SignUpPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [sent, setSent] = useState(false);
  const { pending, error, run } = useAction();

  if (sent) {
    return (
      <div className="space-y-4">
        <h1 className="say text-[3.2rem]">Check your email</h1>
        <p>Open the link we sent to {email}, then sign in.</p>
        <Link href="/sign-in" className="button-quiet">Go to sign in</Link>
      </div>
    );
  }

  return (
    <form
      method="post"
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
        run(() => signUp(email, password, timeZone), () => setSent(true));
      }}
    >
      <h1 className="say text-[3.2rem] mb-8">Create an account</h1>
      <div>
        <label className="label" htmlFor="email">Email</label>
        <input id="email" name="email" type="email" autoComplete="email" required className="field" value={email} onChange={(e) => setEmail(e.target.value)} />
      </div>
      <div>
        <label className="label" htmlFor="password">Password</label>
        <input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required aria-describedby="password-hint" className="field" value={password} onChange={(e) => setPassword(e.target.value)} />
        <p id="password-hint" className="hint mt-1.5">At least 8 characters</p>
      </div>
      <ErrorText>{error}</ErrorText>
      <button type="submit" className="button-main" disabled={pending}>{pending ? "Creating…" : "Create account"}</button>
      <div><Link href="/sign-in" className="button-quiet">I already have an account</Link></div>
    </form>
  );
}
