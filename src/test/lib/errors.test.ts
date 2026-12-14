import { extractClerkError, reportError } from "@/lib/errors";

const { exception } = vi.hoisted(() => ({ exception: vi.fn() }));
vi.mock("@/lib/gtag", () => ({ exception }));

describe("extractClerkError", () => {
  it("returns the first Clerk error's longMessage", () => {
    const err = {
      errors: [{ longMessage: "Password is incorrect." }, { longMessage: "x" }],
    };
    expect(extractClerkError(err)).toBe("Password is incorrect.");
  });

  it("falls back when the errors array is empty", () => {
    expect(extractClerkError({ errors: [] })).toBe(
      "An error occurred. Please try again.",
    );
  });

  it("falls back for a value that is not a Clerk error", () => {
    expect(extractClerkError(new Error("boom"))).toBe(
      "An unexpected error occurred. Please try again.",
    );
    expect(extractClerkError(null)).toBe(
      "An unexpected error occurred. Please try again.",
    );
  });
});

describe("reportError", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("logs the technical detail and sends one non-fatal GA4 exception", () => {
    reportError(new Error("firestore down"), "save card");

    expect(console.error).toHaveBeenCalledWith(
      "[save card]",
      expect.any(Error),
    );
    expect(exception).toHaveBeenCalledTimes(1);
    expect(exception).toHaveBeenCalledWith({
      description: "save card: Error: firestore down",
      fatal: false,
    });
  });

  it("describes a non-Error rejection without throwing", () => {
    reportError("nope", "sync");

    expect(exception).toHaveBeenCalledWith({
      description: "sync: nope",
      fatal: false,
    });
  });

  it("truncates the GA4 description to 100 characters", () => {
    reportError(new Error("x".repeat(500)), "context");

    const { description } = exception.mock.calls[0][0];
    expect(description).toHaveLength(100);
    expect(description.startsWith("context: Error: ")).toBe(true);
  });

  it("does not send Clerk message text that may contain user data", () => {
    const clerkError = {
      errors: [
        {
          code: "form_identifier_not_found",
          longMessage: "Could not find user alice@example.com.",
        },
      ],
    };

    reportError(clerkError, "sign in");

    const { description } = exception.mock.calls[0][0];
    expect(description).toContain("sign in");
    expect(description).toContain("form_identifier_not_found");
    expect(description).not.toContain("alice@example.com");
  });
});
