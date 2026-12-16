/**
 * Preview deployments share production Firebase, so the environment a token was
 * minted in travels in its claims and firestore.rules only accepts writes from
 * "production". Anything else (preview, development, unset) is read-only.
 */
export function deploymentEnvironment(): string {
  if (process.env.VERCEL_ENV === "production") return "production";
  return process.env.VERCEL_ENV ?? "development";
}
