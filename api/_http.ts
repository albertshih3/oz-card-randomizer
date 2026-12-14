import { isIPv6 } from "node:net";
import type { VercelRequest, VercelResponse } from "@vercel/node";

const MAX_BODY_BYTES = 16 * 1024;

/** Marks a response as never cached, including error responses. */
export function noStore(res: VercelResponse): void {
  res.setHeader("Cache-Control", "private, no-store");
}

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
  if (!isIPv6(first)) return first;
  // An IPv4-mapped or NAT64 address is really one IPv4 client, not its /64.
  const embedded = embeddedIPv4(first);
  if (embedded) return embedded;
  // One IPv6 client usually controls a whole /64, so keying on the full address
  // would let it rotate hosts to bypass a per-client limit.
  return ipv6Prefix64(first);
}

/**
 * Turns an IPv6 address into eight 16-bit groups. Handles `::` compression and
 * an embedded IPv4 tail.
 */
function ipv6Groups(address: string): number[] {
  const bare = address.toLowerCase().replace(/%.*$/, "");
  const [head = "", tail = ""] = bare.split("::");
  const expand = (part: string): number[] => {
    if (!part) return [];
    const groups = part.split(":");
    const last = groups[groups.length - 1] ?? "";
    if (!last.includes(".")) return groups.map((group) => parseInt(group, 16));
    const [a, b, c, d] = last.split(".").map(Number);
    return [
      ...groups.slice(0, -1).map((group) => parseInt(group, 16)),
      (a << 8) | b,
      (c << 8) | d,
    ];
  };

  const headGroups = expand(head);
  const tailGroups = expand(tail);
  const missing = Math.max(8 - headGroups.length - tailGroups.length, 0);
  return [...headGroups, ...Array(missing).fill(0), ...tailGroups];
}

function ipv4FromGroups(high: number, low: number): string {
  return `${high >> 8}.${high & 255}.${low >> 8}.${low & 255}`;
}

/** Dotted IPv4 for `::ffff:a.b.c.d` (mapped) or `64:ff9b::a.b.c.d` (NAT64). */
function embeddedIPv4(address: string): string | null {
  const groups = ipv6Groups(address);
  const mapped =
    groups.slice(0, 5).every((group) => group === 0) && groups[5] === 0xffff;
  const nat64 =
    groups[0] === 0x64 &&
    groups[1] === 0xff9b &&
    groups.slice(2, 6).every((group) => group === 0);
  if (!mapped && !nat64) return null;
  return ipv4FromGroups(groups[6], groups[7]);
}

/**
 * The first 64 bits of an IPv6 address, normalized so every address in the same
 * /64 produces one key.
 */
function ipv6Prefix64(address: string): string {
  const prefix = ipv6Groups(address)
    .slice(0, 4)
    .map((group) => group.toString(16))
    .join(":");
  return `${prefix}::/64`;
}

// The local part allows RFC 5322 atext (including apostrophes), with dots only
// between atoms, so quotes, angle brackets, commas, and whitespace stay out.
// Domain labels are letters, digits, and inner hyphens separated by dots, with
// an alphabetic TLD.
const EMAIL_PATTERN =
  /^[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+)*@(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z]{2,63}$/;

export function isValidEmail(value: string): boolean {
  return value.length <= 254 && EMAIL_PATTERN.test(value);
}
