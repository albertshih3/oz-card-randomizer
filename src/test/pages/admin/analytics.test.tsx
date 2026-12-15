const { mockGetToken, mockGetAnalyticsSummary } = vi.hoisted(() => ({
  mockGetToken: vi.fn(),
  mockGetAnalyticsSummary: vi.fn(),
}));

vi.mock("@clerk/react", () => ({
  useAuth: () => ({ getToken: mockGetToken }),
}));
vi.mock("@/utils/admin-api", () => ({
  getAnalyticsSummary: mockGetAnalyticsSummary,
}));

vi.mock("@heroui/skeleton", () => ({
  Skeleton: ({ className }: { className?: string }) => (
    <div className={`skeleton ${className ?? ""}`} data-testid="skeleton" />
  ),
}));
vi.mock("@/components/m3/linear-progress", () => ({
  LinearProgress: ({ visible }: { visible: boolean }) => (
    <div data-testid="linear-progress" data-visible={visible} />
  ),
}));
vi.mock("@/lib/gtag", () => ({ exception: vi.fn() }));

import {
  cleanup,
  render,
  screen,
  fireEvent,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import AdminAnalyticsPage from "@/pages/admin/analytics";
import { exception } from "@/lib/gtag";
import { AdminProgressProvider } from "@/contexts/admin-progress-context";
import { AdminProgressSlot } from "@/components/admin/admin-progress-slot";

function renderWithProgressSlot() {
  return render(
    <AdminProgressProvider>
      <AdminProgressSlot />
      <AdminAnalyticsPage />
    </AdminProgressProvider>,
  );
}

const mockSummary = {
  days: 30,
  series: [
    {
      date: "2026-03-27",
      activeUsers: 5,
      sessions: 8,
      packGenerations: 12,
      exports: 3,
    },
  ],
  current: { activeUsers: 5, sessions: 8, packGenerations: 12, exports: 3 },
  prior: { activeUsers: 2, sessions: 4, packGenerations: 6, exports: 1 },
};

beforeEach(() => {
  vi.clearAllMocks();
  mockGetToken.mockResolvedValue("fake-token");
  mockGetAnalyticsSummary.mockResolvedValue(mockSummary);
});

describe("AdminAnalyticsPage — OAK-95", () => {
  it("shows first-load skeletons with the shared slot idle, then reports range refreshes through the slot", async () => {
    mockGetAnalyticsSummary.mockReturnValueOnce(new Promise(() => {}));
    const first = renderWithProgressSlot();
    expect(screen.getByTestId("linear-progress")).toHaveAttribute(
      "data-visible",
      "false",
    );
    expect(
      screen.getByRole("status", { name: "Loading analytics" }),
    ).toBeInTheDocument();
    first.unmount();

    renderWithProgressSlot();
    await screen.findByText("Active Users");
    expect(screen.getByTestId("linear-progress")).toHaveAttribute(
      "data-visible",
      "false",
    );

    mockGetAnalyticsSummary.mockReturnValueOnce(new Promise(() => {}));
    fireEvent.click(screen.getByRole("button", { name: "7d" }));
    await waitFor(() =>
      expect(screen.getByTestId("linear-progress")).toHaveAttribute(
        "data-visible",
        "true",
      ),
    );
  });

  it("shows shared skeletons for the metric cards and chart while loading, then hides them", async () => {
    mockGetAnalyticsSummary.mockReturnValueOnce(new Promise(() => {}));
    render(<AdminAnalyticsPage />);

    expect(
      screen.getByRole("status", { name: "Loading analytics" }),
    ).toBeInTheDocument();
    expect(screen.getAllByTestId("skeleton")).toHaveLength(14);

    cleanup();
    render(<AdminAnalyticsPage />);
    expect(await screen.findByText("Active Users")).toBeInTheDocument();
    expect(
      screen.queryByRole("status", { name: "Loading analytics" }),
    ).not.toBeInTheDocument();
  });

  it("keeps heading order at h1 then h2 for the chart section", async () => {
    render(<AdminAnalyticsPage />);
    await waitFor(() =>
      expect(screen.getByText("Active Users")).toBeInTheDocument(),
    );
    expect(
      screen.getByRole("heading", { level: 1, name: "Analytics" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        level: 2,
        name: /pack generations & exports/i,
      }),
    ).toBeInTheDocument();
  });

  it("renders 4 metric card titles when data loads", async () => {
    render(<AdminAnalyticsPage />);
    await waitFor(() =>
      expect(screen.getByText("Active Users")).toBeInTheDocument(),
    );
    expect(screen.getByText("Sessions")).toBeInTheDocument();
    expect(
      screen.getAllByText("Generation Runs").length,
    ).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("Exports").length).toBeGreaterThanOrEqual(1);
  });

  it("shows plain-language error, hides skeletons, and logs technical detail on failure", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mockGetAnalyticsSummary.mockRejectedValueOnce(
      new Error("Analytics not configured: secret detail"),
    );
    render(<AdminAnalyticsPage />);
    await waitFor(() =>
      expect(
        screen.getByText(
          "There was a problem loading the dashboard. Please try again.",
        ),
      ).toBeInTheDocument(),
    );
    expect(
      screen.queryByText(/Analytics not configured/),
    ).not.toBeInTheDocument();
    expect(screen.queryAllByTestId("skeleton")).toHaveLength(0);
    expect(screen.getByRole("button", { name: /retry/i })).toBeInTheDocument();
    expect(exception).toHaveBeenCalledWith(
      expect.objectContaining({
        description: expect.stringContaining("load analytics"),
        fatal: false,
      }),
    );
    consoleSpy.mockRestore();
  });

  it("Retry button re-calls getAnalyticsSummary", async () => {
    mockGetAnalyticsSummary.mockRejectedValueOnce(
      new Error("Analytics not configured"),
    );
    render(<AdminAnalyticsPage />);
    await waitFor(() =>
      expect(screen.getByText("Could not load analytics")).toBeInTheDocument(),
    );
    expect(mockGetAnalyticsSummary).toHaveBeenCalledTimes(1);

    mockGetAnalyticsSummary.mockResolvedValueOnce(mockSummary);
    fireEvent.click(screen.getByRole("button", { name: /retry/i }));
    await waitFor(() =>
      expect(mockGetAnalyticsSummary).toHaveBeenCalledTimes(2),
    );
  });

  it("renders a YYYY-MM-DD date as its calendar day in negative-offset time zones", async () => {
    const originalTz = process.env.TZ;
    process.env.TZ = "America/Los_Angeles";
    try {
      mockGetAnalyticsSummary.mockResolvedValueOnce({
        ...mockSummary,
        series: [{ ...mockSummary.series[0], date: "2026-11-01" }],
      });
      render(<AdminAnalyticsPage />);
      await waitFor(() =>
        expect(screen.getByText("Active Users")).toBeInTheDocument(),
      );
      expect(screen.getAllByText("Nov 1").length).toBeGreaterThanOrEqual(1);
      expect(screen.queryByText("Oct 31")).not.toBeInTheDocument();
    } finally {
      process.env.TZ = originalTz;
    }
  });

  it("day selector buttons call fetch with correct days value", async () => {
    render(<AdminAnalyticsPage />);
    await waitFor(() =>
      expect(screen.getByText("Active Users")).toBeInTheDocument(),
    );

    // Initial call was with 30 days
    expect(mockGetAnalyticsSummary).toHaveBeenCalledWith("fake-token", 30);

    mockGetAnalyticsSummary.mockResolvedValueOnce({
      ...mockSummary,
      days: 7,
    });
    fireEvent.click(screen.getByText("7d"));
    await waitFor(() =>
      expect(mockGetAnalyticsSummary).toHaveBeenCalledWith("fake-token", 7),
    );
  });

  it("exposes the selected range with aria-pressed", async () => {
    render(<AdminAnalyticsPage />);
    await waitFor(() =>
      expect(screen.getByText("Active Users")).toBeInTheDocument(),
    );

    expect(screen.getByRole("button", { name: "30d" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("button", { name: "7d" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    expect(screen.getByRole("button", { name: "90d" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );

    fireEvent.click(screen.getByRole("button", { name: "7d" }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "7d" })).toHaveAttribute(
        "aria-pressed",
        "true",
      ),
    );
    expect(screen.getByRole("button", { name: "30d" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });

  it("provides a data table alternative for the chart", async () => {
    render(<AdminAnalyticsPage />);
    const table = await screen.findByRole("table", {
      name: /generation runs and exports/i,
    });
    expect(within(table).getByText("Mar 27")).toBeInTheDocument();
    expect(within(table).getByText("12")).toBeInTheDocument();
    expect(within(table).getByText("3")).toBeInTheDocument();
  });

  it("is one tab stop and moves between bars with arrow keys", async () => {
    const user = userEvent.setup();
    mockGetAnalyticsSummary.mockResolvedValueOnce({
      ...mockSummary,
      series: [
        { ...mockSummary.series[0], date: "2026-03-27", packGenerations: 12 },
        {
          ...mockSummary.series[0],
          date: "2026-03-28",
          packGenerations: 4,
          exports: 1,
        },
        {
          ...mockSummary.series[0],
          date: "2026-03-29",
          packGenerations: 9,
          exports: 2,
        },
      ],
    });
    render(<AdminAnalyticsPage />);
    const points = await screen.findAllByRole("button", {
      name: /\d+ runs, \d+ exports/i,
    });
    expect(points).toHaveLength(3);
    expect(points[0]).toHaveAttribute("tabindex", "0");
    expect(points[1]).toHaveAttribute("tabindex", "-1");
    expect(points[2]).toHaveAttribute("tabindex", "-1");

    screen.getByRole("button", { name: "90d" }).focus();
    await user.tab();
    expect(points[0]).toHaveFocus();
    expect(screen.getByTestId("chart-focus-ring")).toBeInTheDocument();

    await user.keyboard("{ArrowRight}");
    expect(points[1]).toHaveFocus();
    expect(points[1]).toHaveAttribute("tabindex", "0");
    expect(points[0]).toHaveAttribute("tabindex", "-1");
    expect(screen.getByTestId("chart-focus-ring")).toBeInTheDocument();

    await user.keyboard("{ArrowLeft}");
    expect(points[0]).toHaveFocus();

    await user.tab();
    expect(points[1]).not.toHaveFocus();
    expect(points[2]).not.toHaveFocus();
  });

  it("reveals chart values on keyboard focus and tap", async () => {
    render(<AdminAnalyticsPage />);
    const point = await screen.findByRole("button", {
      name: /Mar 27: 12 runs, 3 exports/i,
    });
    expect(screen.queryByTestId("chart-tooltip")).not.toBeInTheDocument();

    fireEvent.focus(point);
    expect(screen.getByTestId("chart-tooltip")).toBeInTheDocument();

    fireEvent.blur(point);
    expect(screen.queryByTestId("chart-tooltip")).not.toBeInTheDocument();

    fireEvent.click(point);
    expect(screen.getByTestId("chart-tooltip")).toBeInTheDocument();
  });
});
