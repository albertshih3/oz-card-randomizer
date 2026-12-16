import { render, screen } from "@testing-library/react";

vi.mock("@/components/navbar", () => ({
  Navbar: () => <nav data-testid="navbar">Navigation</nav>,
}));

vi.mock("react-router-dom", () => ({
  useLocation: () => ({ pathname: "/" }),
}));

vi.mock("framer-motion", () => ({
  useReducedMotion: () => false,
  motion: {
    div: ({
      children,
      initial: _initial,
      animate: _animate,
      exit: _exit,
      transition: _transition,
      variants: _variants,
      ...rest
    }: React.HTMLAttributes<HTMLDivElement> & { [key: string]: unknown }) => (
      <div {...rest}>{children}</div>
    ),
  },
}));

import DefaultLayout from "@/layouts/default";

describe("DefaultLayout", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("renders children with no announcement banner", () => {
    render(
      <DefaultLayout>
        <p>Page content</p>
      </DefaultLayout>,
    );

    expect(screen.getByTestId("navbar")).toBeInTheDocument();
    expect(screen.getByText("Page content")).toBeInTheDocument();
    expect(
      screen.queryByRole("region", { name: /announcement/i }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/version 3/i)).not.toBeInTheDocument();
  });
});
