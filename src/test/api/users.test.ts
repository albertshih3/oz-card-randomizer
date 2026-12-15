import type { VercelRequest, VercelResponse } from "@vercel/node";

const { mockVerifyToken, mockGetUserList, mockCreateInvitation } = vi.hoisted(
  () => ({
    mockVerifyToken: vi.fn(),
    mockGetUserList: vi.fn(),
    mockCreateInvitation: vi.fn(),
  }),
);

vi.mock("@clerk/backend", () => ({
  createClerkClient: vi.fn(() => ({
    users: {
      getUserList: mockGetUserList,
      getUser: vi.fn().mockResolvedValue({
        publicMetadata: { approved: true },
      }),
    },
    invitations: { createInvitation: mockCreateInvitation },
  })),
  verifyToken: (...args: unknown[]) => mockVerifyToken(...args),
}));

vi.mock("../../../api/_rate-limit", () => ({
  enforceRateLimit: vi.fn().mockResolvedValue(true),
}));

// Relative imports -- api/ is outside src/, so @/ alias cannot reach it
import listHandler from "../../../api/users/list";
import inviteHandler from "../../../api/users/invite";

function makeReq(overrides: Partial<VercelRequest> = {}): VercelRequest {
  return {
    method: "GET",
    headers: {},
    body: null,
    ...overrides,
  } as unknown as VercelRequest;
}

interface MockRes {
  res: VercelResponse;
  getStatusCode: () => number;
  getBody: () => unknown;
  getHeaders: () => Record<string, string>;
}

function makeRes(): MockRes {
  let statusCode = 200;
  let body: unknown = null;
  const headers: Record<string, string> = {};
  const res = {
    setHeader: vi.fn((name: string, value: string) => {
      headers[name] = value;
      return res;
    }),
    status: vi.fn((code: number) => {
      statusCode = code;
      return res;
    }),
    json: vi.fn((data: unknown) => {
      body = data;
      return res;
    }),
    end: vi.fn(() => res),
  } as unknown as VercelResponse;
  return {
    res,
    getStatusCode: () => statusCode,
    getBody: () => body,
    getHeaders: () => headers,
  };
}

describe("api/users handlers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // GET /api/users/list
  it("returns 405 for non-GET method", async () => {
    const mock = makeRes();
    await listHandler(makeReq({ method: "POST" }), mock.res);
    expect(mock.getStatusCode()).toBe(405);
  });

  it("returns 401 when Authorization header is missing", async () => {
    const mock = makeRes();
    await listHandler(makeReq({ headers: {} }), mock.res);
    expect(mock.getStatusCode()).toBe(401);
  });

  it("sets no-store before auth so error responses are not cached", async () => {
    const methodMock = makeRes();
    await listHandler(makeReq({ method: "POST" }), methodMock.res);
    expect(methodMock.getHeaders()["Cache-Control"]).toBe("private, no-store");

    const authMock = makeRes();
    await listHandler(makeReq({ headers: {} }), authMock.res);
    expect(authMock.getStatusCode()).toBe(401);
    expect(authMock.getHeaders()["Cache-Control"]).toBe("private, no-store");
  });

  it("returns 401 when verifyToken throws", async () => {
    mockVerifyToken.mockRejectedValueOnce(new Error("bad token"));
    const mock = makeRes();
    await listHandler(
      makeReq({ headers: { authorization: "Bearer badtoken" } }),
      mock.res,
    );
    expect(mock.getStatusCode()).toBe(401);
  });

  it("returns sanitized user array on success", async () => {
    mockVerifyToken.mockResolvedValueOnce({ sub: "user_123" });
    mockGetUserList.mockResolvedValueOnce({
      data: [
        {
          id: "u1",
          emailAddresses: [{ emailAddress: "test@zoo.org" }],
          firstName: "Test",
          lastName: "User",
          lastSignInAt: 1000,
        },
      ],
    });
    const mock = makeRes();
    await listHandler(
      makeReq({ headers: { authorization: "Bearer validtoken" } }),
      mock.res,
    );
    expect(mock.getStatusCode()).toBe(200);
    const users = mock.getBody() as Array<{ id: string; email: string }>;
    expect(users[0].email).toBe("test@zoo.org");
    expect(users[0]).not.toHaveProperty("emailAddresses");
  });

  // POST /api/users/invite
  it("returns 405 for non-POST method on invite", async () => {
    const mock = makeRes();
    await inviteHandler(makeReq({ method: "GET" }), mock.res);
    expect(mock.getStatusCode()).toBe(405);
  });

  it("returns 401 when token is invalid on invite", async () => {
    mockVerifyToken.mockRejectedValueOnce(new Error("bad"));
    const mock = makeRes();
    await inviteHandler(
      makeReq({
        method: "POST",
        headers: { authorization: "Bearer bad" },
        body: { email: "x@y.com" },
      }),
      mock.res,
    );
    expect(mock.getStatusCode()).toBe(401);
  });

  it("returns 400 when email is missing", async () => {
    mockVerifyToken.mockResolvedValueOnce({ sub: "user_123" });
    const mock = makeRes();
    await inviteHandler(
      makeReq({
        method: "POST",
        headers: {
          authorization: "Bearer tok",
          "content-type": "application/json",
        },
        body: {},
      }),
      mock.res,
    );
    expect(mock.getStatusCode()).toBe(400);
  });

  it("returns 200 and { success: true } on success", async () => {
    mockVerifyToken.mockResolvedValueOnce({ sub: "user_123" });
    mockCreateInvitation.mockResolvedValueOnce({});
    const mock = makeRes();
    await inviteHandler(
      makeReq({
        method: "POST",
        headers: {
          authorization: "Bearer tok",
          "content-type": "application/json",
        },
        body: { email: "new@zoo.org" },
      }),
      mock.res,
    );
    expect(mock.getStatusCode()).toBe(200);
    expect(mock.getBody()).toEqual({ success: true });
  });

  it("marks error and success responses no-store from the start on invite", async () => {
    const error = makeRes();
    await inviteHandler(makeReq({ method: "GET" }), error.res);
    expect(error.getStatusCode()).toBe(405);
    expect(error.getHeaders()["Cache-Control"]).toBe("private, no-store");

    mockVerifyToken.mockResolvedValueOnce({ sub: "user_123" });
    mockCreateInvitation.mockResolvedValueOnce({});
    const success = makeRes();
    await inviteHandler(
      makeReq({
        method: "POST",
        headers: {
          authorization: "Bearer tok",
          "content-type": "application/json",
        },
        body: { email: "new@zoo.org" },
      }),
      success.res,
    );
    expect(success.getStatusCode()).toBe(200);
    expect(success.getHeaders()["Cache-Control"]).toBe("private, no-store");
  });

  describe("POST /api/users/invite hardening", () => {
    const auth = {
      authorization: "Bearer tok",
      "content-type": "application/json",
    };

    beforeEach(() => {
      mockVerifyToken.mockResolvedValue({ sub: "user_123" });
    });

    it("returns a generic error instead of Clerk's message", async () => {
      const spy = vi.spyOn(console, "error").mockImplementation(() => {});
      mockCreateInvitation.mockRejectedValueOnce({
        errors: [
          {
            code: "internal_error",
            message: "Identifier new@zoo.org already exists.",
          },
        ],
      });
      const mock = makeRes();
      await inviteHandler(
        makeReq({
          method: "POST",
          headers: auth,
          body: { email: "new@zoo.org" },
        }),
        mock.res,
      );

      expect(mock.getStatusCode()).toBe(500);
      expect(mock.getBody()).toEqual({
        error: "Failed to send invitation. Please try again.",
      });
      expect(spy).toHaveBeenCalledWith(
        "[POST /api/users/invite] invitation failed",
        { inviter: "user_123", invitee: "new@zoo.org" },
        expect.objectContaining({ errors: expect.any(Array) }),
      );
      spy.mockRestore();
    });

    it("logs an invitee containing %s verbatim without using it as a format string", async () => {
      const spy = vi.spyOn(console, "error").mockImplementation(() => {});
      mockCreateInvitation.mockRejectedValueOnce({
        errors: [{ code: "internal_error", message: "failed" }],
      });
      const invitee = "user%s@example.com";
      const mock = makeRes();
      await inviteHandler(
        makeReq({
          method: "POST",
          headers: auth,
          body: { email: invitee },
        }),
        mock.res,
      );

      expect(mock.getStatusCode()).toBe(500);
      expect(spy.mock.calls[0][0]).toBe(
        "[POST /api/users/invite] invitation failed",
      );
      expect(spy.mock.calls[0][0]).not.toContain("%s");
      expect(spy.mock.calls[0][1]).toEqual({
        inviter: "user_123",
        invitee,
      });
      spy.mockRestore();
    });

    it("maps a duplicate invitation to a specific friendly message", async () => {
      const spy = vi.spyOn(console, "error").mockImplementation(() => {});
      mockCreateInvitation.mockRejectedValueOnce({
        errors: [
          {
            code: "duplicate_record",
            message: "Identifier new@zoo.org already has a pending invitation.",
          },
        ],
      });
      const mock = makeRes();
      await inviteHandler(
        makeReq({
          method: "POST",
          headers: auth,
          body: { email: "new@zoo.org" },
        }),
        mock.res,
      );

      expect(mock.getStatusCode()).toBe(409);
      expect(mock.getBody()).toEqual({
        error: "This email already has a pending invitation",
      });
      expect(JSON.stringify(mock.getBody())).not.toContain("Identifier");
      spy.mockRestore();
    });

    it("sets an expiry on the invitation", async () => {
      mockCreateInvitation.mockResolvedValueOnce({});
      const mock = makeRes();
      await inviteHandler(
        makeReq({
          method: "POST",
          headers: auth,
          body: { email: "new@zoo.org" },
        }),
        mock.res,
      );

      expect(mock.getStatusCode()).toBe(200);
      expect(mockCreateInvitation).toHaveBeenCalledWith(
        expect.objectContaining({
          emailAddress: "new@zoo.org",
          expiresInDays: 14,
        }),
      );
    });
  });

  describe("GET /api/users/list completeness", () => {
    const auth = { headers: { authorization: "Bearer validtoken" } };
    const user = (id: string, emails: string[], primary?: string) => ({
      id,
      primaryEmailAddressId: primary ?? null,
      emailAddresses: emails.map((email, i) => ({
        id: `e${i}`,
        emailAddress: email,
      })),
      firstName: null,
      lastName: null,
      lastSignInAt: null,
    });

    beforeEach(() => {
      mockVerifyToken.mockResolvedValue({ sub: "user_1" });
    });

    it("returns every page beyond the first 100 users", async () => {
      const page = Array.from({ length: 100 }, (_, i) =>
        user(`u${i}`, ["a@b.co"]),
      );
      mockGetUserList
        .mockResolvedValueOnce({ data: page })
        .mockResolvedValueOnce({ data: [user("last", ["z@b.co"])] });
      const mock = makeRes();
      await listHandler(makeReq(auth), mock.res);
      expect(mock.getBody()).toHaveLength(101);
      expect(mockGetUserList).toHaveBeenLastCalledWith({
        limit: 100,
        offset: 100,
      });
    });

    it("stops at a bounded number of pages", async () => {
      const page = Array.from({ length: 100 }, (_, i) =>
        user(`u${i}`, ["a@b.co"]),
      );
      mockGetUserList.mockReset();
      mockGetUserList.mockResolvedValue({ data: page });
      const mock = makeRes();
      await listHandler(makeReq(auth), mock.res);
      expect(mockGetUserList).toHaveBeenCalledTimes(10);
    });

    it("returns the primary email, not the first one", async () => {
      mockGetUserList.mockReset();
      mockGetUserList.mockResolvedValue({
        data: [user("u1", ["old@b.co", "main@b.co"], "e1")],
      });
      const mock = makeRes();
      await listHandler(makeReq(auth), mock.res);
      expect((mock.getBody() as Array<{ email: string }>)[0].email).toBe(
        "main@b.co",
      );
    });

    it("falls back when no primary email is set", async () => {
      mockGetUserList.mockReset();
      mockGetUserList.mockResolvedValue({ data: [user("u1", ["a@b.co"])] });
      const mock = makeRes();
      await listHandler(makeReq(auth), mock.res);
      expect((mock.getBody() as Array<{ email: string }>)[0].email).toBe(
        "a@b.co",
      );
    });
  });
});
