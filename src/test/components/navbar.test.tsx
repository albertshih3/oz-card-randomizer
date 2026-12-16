import React from "react";

let mockIsSignedIn = false;
let mockIsDark = false;

vi.mock("@clerk/react", () => ({
  Show: ({
    when,
    children,
  }: {
    when: "signed-in" | "signed-out";
    children: React.ReactNode;
  }) => ((when === "signed-in") === mockIsSignedIn ? <>{children}</> : null),
  UserButton: () => <div data-testid="user-button" />,
  useUser: () => ({
    user: mockIsSignedIn ? { publicMetadata: { approved: true } } : null,
  }),
}));

const mockNavigate = vi.fn();
vi.mock("react-router-dom", () => ({
  useNavigate: () => mockNavigate,
}));

vi.mock("@/lib/gtag", () => ({
  event: vi.fn(),
}));

vi.mock("@heroui/navbar", () => ({
  Navbar: ({ children }: { children: React.ReactNode }) => (
    <nav>{children}</nav>
  ),
  NavbarBrand: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
  NavbarContent: ({
    children,
    as,
  }: {
    children: React.ReactNode;
    as?: React.ElementType;
  }) => {
    const Tag = as ?? "ul";
    return <Tag>{children}</Tag>;
  },
  NavbarItem: ({ children }: { children: React.ReactNode }) => (
    <li>{children}</li>
  ),
  NavbarMenuToggle: () => <button />,
  NavbarMenu: ({ children }: { children: React.ReactNode }) => (
    <ul>{children}</ul>
  ),
  NavbarMenuItem: ({ children }: { children: React.ReactNode }) => (
    <li>{children}</li>
  ),
}));

vi.mock("@heroui/link", () => ({
  Link: ({
    children,
    href,
    onPress,
  }: {
    children: React.ReactNode;
    href: string;
    onPress?: () => void;
  }) => (
    <a href={href} onClick={onPress}>
      {children}
    </a>
  ),
  link: () => "",
}));

vi.mock("@heroui/theme", () => ({
  link: () => "",
}));

vi.mock("@/components/theme-switch", () => ({
  ThemeSwitch: () => <div data-testid="theme-switch" />,
}));

vi.mock("@/hooks/use-theme", () => ({
  useTheme: () => ({ isDark: mockIsDark }),
}));

vi.mock("@/config/site", () => ({
  siteConfig: {
    navItems: [
      { label: "Home", href: "/" },
      { label: "Changelog", href: "/changelog" },
      { label: "Usage", href: "/about" },
    ],
    navMenuItems: [
      { label: "Home", href: "/" },
      { label: "Changelog", href: "/changelog" },
      { label: "Usage", href: "/about" },
    ],
  },
}));

import { render, screen } from "@testing-library/react";
import { Navbar } from "@/components/navbar";

describe("Navbar", () => {
  beforeEach(() => {
    mockIsSignedIn = false;
    mockIsDark = false;
    vi.clearAllMocks();
  });

  it("swaps to the light logo in dark mode with a consistent alt", () => {
    const { rerender } = render(<Navbar />);
    const logo = screen.getByRole("img", {
      name: "Booster Pack Generator home",
    });
    expect(logo).toHaveAttribute("src", "/csclogo.svg");

    mockIsDark = true;
    rerender(<Navbar />);
    expect(
      screen.getByRole("img", { name: "Booster Pack Generator home" }),
    ).toHaveAttribute("src", "/csclogo-light.svg");
  });

  it("does not show Admin link when signed out", () => {
    mockIsSignedIn = false;
    render(<Navbar />);
    expect(screen.queryByText("Admin")).not.toBeInTheDocument();
  });

  it("shows Admin link when signed in", () => {
    mockIsSignedIn = true;
    render(<Navbar />);
    expect(screen.getAllByText("Admin").length).toBeGreaterThan(0);
  });

  it("does not show Edit Cards link for any user", () => {
    mockIsSignedIn = false;
    render(<Navbar />);
    expect(screen.queryByText("Edit Cards")).not.toBeInTheDocument();
  });

  it("does not show Categories link for any user", () => {
    mockIsSignedIn = false;
    render(<Navbar />);
    expect(screen.queryByText("Categories")).not.toBeInTheDocument();
  });

  it("only renders list items as direct children of the navigation list", () => {
    render(<Navbar />);
    const lists = document.querySelectorAll("ul");
    expect(lists.length).toBeGreaterThan(0);
    for (const list of lists) {
      for (const child of Array.from(list.children)) {
        expect(child.tagName).toBe("LI");
      }
    }
  });

  it("shows Home, Changelog, and Usage for unauthenticated users", () => {
    mockIsSignedIn = false;
    render(<Navbar />);
    expect(screen.getAllByText("Home").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Changelog").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Usage").length).toBeGreaterThan(0);
  });
});
