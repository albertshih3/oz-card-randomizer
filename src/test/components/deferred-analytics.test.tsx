import { act, render, screen } from "@testing-library/react";

vi.mock("@vercel/analytics/react", () => ({
  Analytics: () => <div data-testid="vercel-analytics" />,
}));

import { DeferredAnalytics } from "@/components/deferred-analytics";

describe("DeferredAnalytics", () => {
  it("waits until idle/timeout before mounting analytics", () => {
    vi.useFakeTimers();
    vi.stubGlobal("requestIdleCallback", undefined);
    try {
      render(<DeferredAnalytics />);
      expect(screen.queryByTestId("vercel-analytics")).not.toBeInTheDocument();
      act(() => {
        vi.advanceTimersByTime(1);
      });
      expect(screen.getByTestId("vercel-analytics")).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
      vi.unstubAllGlobals();
    }
  });
});
