import { exception } from "@/lib/gtag";

const CLERK_FALLBACK = "An error occurred. Please try again.";
const UNKNOWN_FALLBACK = "An unexpected error occurred. Please try again.";
const MAX_GA4_DESCRIPTION = 100;

interface ClerkErrorEntry {
  code?: string;
  longMessage?: string;
}

/** Clerk throws `{ errors: [{ code, longMessage }] }`. */
function clerkErrors(err: unknown): ClerkErrorEntry[] | null {
  if (
    err !== null &&
    typeof err === "object" &&
    "errors" in err &&
    Array.isArray((err as { errors: unknown[] }).errors)
  ) {
    return (err as { errors: ClerkErrorEntry[] }).errors;
  }
  return null;
}

export function extractClerkError(err: unknown): string {
  const errors = clerkErrors(err);
  if (errors) {
    return errors[0]?.longMessage ?? CLERK_FALLBACK;
  }
  return UNKNOWN_FALLBACK;
}

function describeForAnalytics(err: unknown): string {
  const errors = clerkErrors(err);
  if (errors) {
    // Clerk messages can echo the submitted email or username; only the
    // machine-readable code is safe for analytics.
    const code = errors[0]?.code;
    return `Clerk ${typeof code === "string" && code ? code : "unknown"}`;
  }
  return err instanceof Error ? `${err.name}: ${err.message}` : String(err);
}

/**
 * One reporting path for caught errors: the raw detail goes to the console and
 * to GA4 as a non-fatal `exception`, while the user sees plain-language copy.
 */
export function reportError(err: unknown, context: string): void {
  console.error(`[${context}]`, err);
  const description = `${context}: ${describeForAnalytics(err)}`.slice(
    0,
    MAX_GA4_DESCRIPTION,
  );
  exception({ description, fatal: false });
}
