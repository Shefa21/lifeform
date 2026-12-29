"use client";

import { useEffect, useState, useTransition } from "react";
import { attempt, type Result } from "@/lib/result";

export function useAction() {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!pending) return;
    const timer = setTimeout(() => setSlow(true), 8000);
    return () => {
      clearTimeout(timer);
      setSlow(false);
    };
  }, [pending]);

  /** `notDone` is what to say when the connection drops. */
  function run(action: () => Promise<Result>, onSuccess?: () => void, notDone?: string) {
    if (pending) return;
    setError(null);
    start(async () => {
      const result = await attempt(action, onSuccess, notDone);
      if (!result.ok) setError(result.error);
    });
  }
  return { pending, slow, error, setError, run };
}
