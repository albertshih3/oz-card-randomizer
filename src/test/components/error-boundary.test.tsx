import React from "react";
import { render, screen } from "@testing-library/react";

const { exception } = vi.hoisted(() => ({ exception: vi.fn() }));
vi.mock("@/lib/gtag", () => ({ exception }));

import { ErrorBoundary } from "@/components/error-boundary";

function Explode(): React.ReactNode {
  throw new Error("secret render detail");
}

describe("ErrorBoundary", () => {
  it("shows plain-language copy, hides raw errors, and reports the exception", () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    render(
      <ErrorBoundary>
        <Explode />
      </ErrorBoundary>,
    );

    expect(screen.getByText("Something went wrong")).toBeInTheDocument();
    expect(screen.queryByText(/secret render detail/)).not.toBeInTheDocument();
    expect(exception).toHaveBeenCalledWith(
      expect.objectContaining({
        description: expect.stringContaining("render error"),
        fatal: false,
      }),
    );
    consoleSpy.mockRestore();
  });
});
