"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { setNewPassword } from "@/actions/auth";
import { ErrorText } from "@/components/error-text";
import { useAction } from "@/components/use-action";
import { useReady } from "@/components/use-device";

export default function ResetPasswordPage() {
  const ready = useReady();
  return ready ? <ResetForm /> : null;
}

function ResetForm() {
  // The emailed link carries the session after the "#", which is never sent to a server by itself.
  const [tokens] = useState(() => {
    const hash = new URLSearchParams(window.location.hash.slice(1));
    const access_token = hash.get("access_token");
    const refresh_token = hash.get("refresh_token");
    return access_token && refresh_token ? { access_token, refresh_token } : null;
  });
  const [password, setPassword] = useState("");
  const { pending, error, run } = useAction();

  useEffect(() => {
    if (window.location.hash || window.location.search) {
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, []);

  if (!tokens) {
    return (
      <div className="space-y-4">
        <h1 className="say text-[3.2rem]">This link no longer works</h1>
        <p>Links work once, for one hour.</p>
        <Link href="/forgot-password" className="button-main">Get a new link</Link>
      </div>
    );
  }

  return (
    <form
      method="post"
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => setNewPassword(password, tokens));
      }}
    >
      <h1 className="say text-[3.2rem] mb-8">Choose a new password</h1>
      <div>
        <label className="label" htmlFor="password">New password</label>
        <input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required aria-describedby="password-hint" className="field" value={password} onChange={(e) => setPassword(e.target.value)} />
        <p id="password-hint" className="hint mt-1.5">At least 8 characters</p>
      </div>
      <ErrorText>{error}</ErrorText>
      <button type="submit" className="button-main" disabled={pending}>{pending ? "Saving…" : "Save password"}</button>
    </form>
  );
}
