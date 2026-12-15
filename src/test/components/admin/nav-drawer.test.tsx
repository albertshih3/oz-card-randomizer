import React from "react";

const { mockGetCategories } = vi.hoisted(() => ({
  mockGetCategories: vi.fn(),
}));

vi.mock("react-router-dom", () => ({
  useNavigate: () => vi.fn(),
  useLocation: () => ({ pathname: "/admin" }),
}));
vi.mock("@clerk/react", () => ({
  UserButton: () => <span data-testid="user-button" />,
}));
vi.mock("@/hooks/use-theme", () => ({
  useTheme: () => ({ isDark: false, toggleTheme: vi.fn() }),
}));
vi.mock("@/contexts/tutorial-context", () => ({
  useTutorial: () => ({ isActive: false, startTutorial: vi.fn() }),
}));
vi.mock("@/contexts/admin-filters-context", () => ({
  useAdminFiltersContext: () => ({
    filters: {
      selectedCategory: "all",
      viewMode: "list",
      searchQuery: "",
      statusFilter: "all",
    },
    setSelectedCategory: vi.fn(),
    categoryRefreshKey: 0,
    bumpCategoryRefreshKey: vi.fn(),
  }),
}));
vi.mock("@/utils/categories", () => ({
  getCategories: mockGetCategories,
}));
vi.mock("@/lib/errors", () => ({ reportError: vi.fn() }));
vi.mock("framer-motion", () => ({
  AnimatePresence: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
  motion: {
    div: ({
      children,
      ...rest
    }: React.HTMLAttributes<HTMLDivElement> & { [key: string]: unknown }) => {
      const {
        variants: _v,
        initial: _i,
        animate: _a,
        exit: _e,
        transition: _t,
        ...dom
      } = rest;
      return <div {...dom}>{children}</div>;
    },
    aside: ({
      children,
      ...rest
    }: React.HTMLAttributes<HTMLElement> & { [key: string]: unknown }) => {
      const {
        variants: _v,
        initial: _i,
        animate: _a,
        exit: _e,
        transition: _t,
        ...dom
      } = rest;
      return <aside {...dom}>{children}</aside>;
    },
  },
}));

import { act, render, screen } from "@testing-library/react";
import { NavDrawer } from "@/components/admin/nav-drawer";

describe("NavDrawer category skeleton", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows shared skeleton bars while categories load, then replaces them", async () => {
    let resolveCategories = (_: unknown) => {};
    mockGetCategories.mockImplementationOnce(
      () => new Promise((resolve) => (resolveCategories = resolve)),
    );
    render(<NavDrawer isOpen={false} onClose={() => {}} />);

    expect(
      screen.getByRole("status", { name: "Loading category list" }),
    ).toBeInTheDocument();

    await act(async () =>
      resolveCategories([
        {
          id: "africansavanna",
          name: "africansavanna",
          displayName: "African Savannah",
          isWildcardEligible: false,
        },
      ]),
    );

    expect(
      screen.queryByRole("status", { name: "Loading category list" }),
    ).not.toBeInTheDocument();
    expect(screen.getByText("African Savannah")).toBeInTheDocument();
  });
});
