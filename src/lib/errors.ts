import { exception } from "@/lib/gtag";

const CLERK_FALLBACK = "An error occurred. Please try again.";
const UNKNOWN_FALLBACK = "An unexpected error occurred. Please try again.";

/** Clerk throws `{ errors: [{ longMessage }] }`; anything else is unexpected. */
export function extractClerkError(err: unknown): string {
  if (
    err !== null &&
    typeof err === "object" &&
    "errors" in err &&
    Array.isArray((err as { errors: unknown[] }).errors)
  ) {
    const errors = (err as { errors: { longMessage?: string }[] }).errors;
    return errors[0]?.longMessage ?? CLERK_FALLBACK;
  }
  return UNKNOWN_FALLBACK;
}

/**
 * One reporting path for caught errors: the raw detail goes to the console and
 * to GA4 as a non-fatal `exception`, while the user sees plain-language copy.
 */
export function reportError(err: unknown, context: string): void {
  console.error(`[${context}]`, err);
  const description =
    err instanceof Error ? `${err.name}: ${err.message}` : String(err);
  exception({ description: `${context}: ${description}`, fatal: false });
}
