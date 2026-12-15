import type { VercelRequest, VercelResponse } from "@vercel/node";
import { requireApproved, clerkClient } from "../_auth.js";
import { isValidEmail, noStore, readJsonObject } from "../_http.js";
import { enforceRateLimit } from "../_rate-limit.js";

/** Invitations are short-lived: a stale one must not grant approval months later. */
const INVITATION_EXPIRY_DAYS = 14;

function isDuplicateInvitationError(err: unknown): boolean {
  if (err === null || typeof err !== "object" || !("errors" in err)) {
    return false;
  }
  const errors = (err as { errors?: unknown }).errors;
  if (!Array.isArray(errors)) return false;
  return errors.some(
    (entry) =>
      entry !== null &&
      typeof entry === "object" &&
      (entry as { code?: unknown }).code === "duplicate_record",
  );
}

export default async function handler(
  req: VercelRequest,
  res: VercelResponse,
): Promise<void> {
  noStore(res);

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    res.status(405).end();
    return;
  }

  let userId: string;
  try {
    ({ userId } = await requireApproved(req, res));
  } catch {
    return;
  }

  const body = readJsonObject(req, res);
  if (!body) return;

  const { email } = body;
  if (typeof email !== "string" || email.trim() === "") {
    res.status(400).json({ error: "email is required" });
    return;
  }

  if (!isValidEmail(email.trim())) {
    res.status(400).json({ error: "Invalid email address." });
    return;
  }

  const allowed = await enforceRateLimit(res, {
    bucket: "invite",
    key: userId,
    limit: 20,
    windowSeconds: 3600,
    whenUnavailable: "allow",
  });
  if (!allowed) return;

  const appUrl =
    process.env.APP_URL ??
    process.env.VITE_APP_URL ??
    "https://ozboosterpacks.albertshih.org";

  const invitee = email.trim();

  try {
    await clerkClient.invitations.createInvitation({
      emailAddress: invitee,
      redirectUrl: `${appUrl}/sign-in`,
      expiresInDays: INVITATION_EXPIRY_DAYS,
      // Copied to the user's publicMetadata when the invitation is accepted.
      publicMetadata: { approved: true },
    });
    res.status(200).json({ success: true });
  } catch (err) {
    // Clerk's message can describe existing accounts, so it stays in the log
    // (with who invited whom) rather than reaching the caller.
    console.error(
      "[POST /api/users/invite] invitation failed",
      { inviter: userId, invitee },
      err,
    );
    if (isDuplicateInvitationError(err)) {
      res
        .status(409)
        .json({ error: "This email already has a pending invitation" });
      return;
    }
    res
      .status(500)
      .json({ error: "Failed to send invitation. Please try again." });
  }
}
