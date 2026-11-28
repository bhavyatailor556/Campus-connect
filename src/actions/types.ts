/**
 * Structured result returned by every Server Action used with useActionState.
 * Actions never throw for expected failures; `ok: false` carries a safe,
 * user-facing message plus optional per-field errors from Zod.
 */
export type FormResult = {
  ok: true;
  message?: string;
  /** Client may navigate here after success (auth flows). */
  redirectTo?: string;
}
| {
  ok: false;
  message: string;
  fieldErrors?: Record<string, string[]>;
};

/** Flattens a Zod error into fieldErrors keyed by dot-joined path. */
export function fieldErrorsFromZod(error: {
  issues: { path: (string | number | symbol)[]; message: string }[];
}): Record<string, string[]> {
  const result: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = issue.path.length > 0 ? issue.path.join(".") : "_form";
    (result[key] ??= []).push(issue.message);
  }
  return result;
}
