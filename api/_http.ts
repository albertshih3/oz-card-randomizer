import { isIPv6 } from "node:net";
import type { VercelRequest, VercelResponse } from "@vercel/node";

const MAX_BODY_BYTES = 16 * 1024;

/**
 * Size of the body actually received, not the declared Content-Length. A
 * chunked request can omit that header, so the header check alone is not enough.
 */
function bodyByteLength(body: unknown): number {
  if (typeof body === "string") return Buffer.byteLength(body, "utf8");
  if (body instanceof Uint8Array) return body.byteLength;
  if (body === undefined || body === null) return 0;
  const serialized = JSON.stringify(body);
  return serialized === undefined ? 0 : Buffer.byteLength(serialized, "utf8");
}

/**
 * Returns the request's JSON object body, or responds with a 4xx and returns
 * null. Rejects oversized and non-JSON requests, and anything that is not a
 * plain object (arrays, strings, null). Reading req.body can itself throw on
 * malformed JSON, so that stays inside this guard.
 */
export function readJsonObject(
  req: VercelRequest,
  res: VercelResponse,
): Record<string, unknown> | null {
  if (Number(req.headers["content-length"] ?? 0) > MAX_BODY_BYTES) {
    res.status(413).json({ error: "Request is too large." });
    return null;
  }

  const contentType = String(req.headers["content-type"] ?? "");
  if (!contentType.toLowerCase().startsWith("application/json")) {
    res.status(415).json({ error: "Content-Type must be application/json." });
    return null;
  }

  let body: unknown;
  try {
    body = req.body;
  } catch {
    res.status(400).json({ error: "Invalid JSON." });
    return null;
  }

  if (bodyByteLength(body) > MAX_BODY_BYTES) {
    res.status(413).json({ error: "Request is too large." });
    return null;
  }

  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    res.status(400).json({ error: "Invalid request body." });
    return null;
  }
  return body as Record<string, unknown>;
}

/** The client address as set by Vercel's edge, which clients cannot spoof. */
export function clientAddress(req: VercelRequest): string {
  const header =
    req.headers["x-vercel-forwarded-for"] ?? req.headers["x-real-ip"] ?? "";
  const value = Array.isArray(header) ? header[0] : header;
  const first = value.split(",")[0].trim();
  if (!first) return "unknown";
  // One IPv6 client usually controls a whole /64, so keying on the full address
  // would let it rotate hosts to bypass a per-client limit.
  return isIPv6(first) ? ipv6Prefix64(first) : first;
}

/**
 * The first 64 bits of an IPv6 address, normalized so every address in the same
 * /64 produces one key. Handles `::` compression and an embedded IPv4 tail.
 */
function ipv6Prefix64(address: string): string {
  const bare = address.toLowerCase().replace(/%.*$/, "");
  const [head = "", tail = ""] = bare.split("::");
  const expand = (part: string): string[] => {
    if (!part) return [];
    const groups = part.split(":");
    const last = groups[groups.length - 1] ?? "";
    if (!last.includes(".")) return groups;
    const [a, b, c, d] = last.split(".").map(Number);
    return [
      ...groups.slice(0, -1),
      ((a << 8) | b).toString(16),
      ((c << 8) | d).toString(16),
    ];
  };

  const headGroups = expand(head);
  const tailGroups = expand(tail);
  const missing = Math.max(8 - headGroups.length - tailGroups.length, 0);
  const groups = [
    ...headGroups,
    ...Array.from({ length: missing }, () => "0"),
    ...tailGroups,
  ];
  const prefix = groups
    .slice(0, 4)
    .map((group) => group.replace(/^0+(?=.)/, ""))
    .join(":");
  return `${prefix}::/64`;
}

// The local part is restricted to characters that cannot appear in a header
// list or a second recipient (quotes, angle brackets, commas, semicolons).
const EMAIL_PATTERN = /^[A-Za-z0-9._%+-]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(value: string): boolean {
  return value.length <= 254 && EMAIL_PATTERN.test(value);
}
