"use client";

import { useState, useTransition } from "react";
import { attempt, type Result } from "@/lib/result";

export function useAction() {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  function run(action: () => Promise<Result>, onSuccess?: () => void) {
    if (pending) return;
    setError(null);
    start(async () => {
      const result = await attempt(action, onSuccess);
      if (!result.ok) setError(result.error);
    });
  }
  return { pending, error, setError, run };
}
