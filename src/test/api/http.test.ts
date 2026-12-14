import type { VercelRequest } from "@vercel/node";

import { clientAddress } from "../../../api/_http";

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
    ["::ffff:203.0.113.7", "0:0:0:0::/64"],
  ])("keys the IPv6 address %s by its /64 prefix", (input, expected) => {
    expect(clientAddress(makeReq({ "x-vercel-forwarded-for": input }))).toBe(
      expected,
    );
  });

  it("uses only the first address in a forwarded chain", () => {
    expect(
      clientAddress(
        makeReq({
          "x-vercel-forwarded-for": "2001:db8::1, 198.51.100.2",
        }),
      ),
    ).toBe("2001:db8:0:0::/64");
  });
});
