import type { VercelRequest } from "@vercel/node";

import { clientAddress, isValidEmail } from "../../../api/_http";

function makeReq(headers: Record<string, string>): VercelRequest {
  return { headers } as unknown as VercelRequest;
}

describe("clientAddress", () => {
  it("leaves an IPv4 address unchanged", () => {
    expect(
      clientAddress(makeReq({ "x-vercel-forwarded-for": "203.0.113.7" })),
    ).toBe("203.0.113.7");
  });

  it("leaves an unknown address unchanged", () => {
    expect(clientAddress(makeReq({}))).toBe("unknown");
  });

  it.each([
    ["2001:db8:abcd:1234:5678:9abc:def0:1", "2001:db8:abcd:1234::/64"],
    ["2001:db8::1", "2001:db8:0:0::/64"],
    ["::1", "0:0:0:0::/64"],
    ["::ffff:203.0.113.7", "203.0.113.7"],
    ["::ffff:cb00:7107", "203.0.113.7"],
    ["64:ff9b::203.0.113.7", "203.0.113.7"],
  ])(
    "keys the IPv6 address %s as %s, unmapping IPv4-mapped and NAT64 addresses",
    (input, expected) => {
      expect(clientAddress(makeReq({ "x-vercel-forwarded-for": input }))).toBe(
        expected,
      );
    },
  );

  it("uses only the first address in a forwarded chain", () => {
    expect(
      clientAddress(
        makeReq({
          "x-vercel-forwarded-for": "2001:db8::1, 198.51.100.2",
        }),
      ),
    ).toBe("2001:db8:0:0::/64");
  });

  it("keys an IPv6 address with a zone the same as without it", () => {
    const withZone = clientAddress(
      makeReq({ "x-vercel-forwarded-for": "fe80::1%eth0" }),
    );
    const withoutZone = clientAddress(
      makeReq({ "x-vercel-forwarded-for": "fe80::1" }),
    );
    expect(withZone).toBe(withoutZone);
    expect(withZone).toBe("fe80:0:0:0::/64");
  });
});

describe("isValidEmail", () => {
  it.each([
    "staff@oaklandzoo.org",
    "staff+test@oaklandzoo.org",
    "first.last@sub.example.co",
    "user_name%tag-1@example.com",
    "o'brien@example.com",
    "USER@EXAMPLE.COM",
  ])("accepts %s", (email) => {
    expect(isValidEmail(email)).toBe(true);
  });

  it.each([
    ['"quoted"@example.com', "quotes in the local part"],
    ['user"name@example.com', "a quote in the local part"],
    ["a<b@example.com", "an angle bracket in the local part"],
    ["a>b@example.com", "an angle bracket in the local part"],
    ["a,b@example.com", "a comma in the local part"],
    ["a;b@example.com", "a semicolon in the local part"],
    [".leading@example.com", "a leading dot in the local part"],
    ["trailing.@example.com", "a trailing dot in the local part"],
    ["double..dot@example.com", "consecutive dots in the local part"],
    ["user name@example.com", "a space in the local part"],
    [" user@example.com", "leading whitespace"],
    ["user@example.com ", "trailing whitespace"],
    ["user\t@example.com", "a tab"],
    ["user@example", "a domain without a dot"],
    ["a@x.com,evil.com", "a comma in the domain"],
    ["a@x.com;evil.com", "a semicolon in the domain"],
    ["a@<x.com>", "angle brackets in the domain"],
    ['a@x"y.com', "a quote in the domain"],
    ["a@x..com", "an empty domain label"],
    ["a@-x.com", "a leading hyphen in a domain label"],
    ["a@x-.com", "a trailing hyphen in a domain label"],
    ["a@x_y.com", "an underscore in the domain"],
    ["a@x.com.", "a trailing dot in the domain"],
    ["a@x.c", "a one-letter TLD"],
    ["@example.com", "an empty local part"],
    ["user@", "an empty domain"],
    [`${"a".repeat(250)}@example.com`, "a total length above 254"],
  ])("rejects %s (%s)", (email) => {
    expect(isValidEmail(email)).toBe(false);
  });
});
