/** Unwraps a query. A failed query shows the error page, never an empty list that looks like lost data. */
export function must<T>({ data, error }: { data: T | null; error: { message: string } | null }): T {
  if (error || data === null) throw new Error(`Query failed: ${error?.message ?? "no data"}`);
  return data;
}
