import React from "react";

const { mockGetToken, mockListUsers, mockInviteUser } = vi.hoisted(() => ({
  mockGetToken: vi.fn(),
  mockListUsers: vi.fn(),
  mockInviteUser: vi.fn(),
}));
let mockIsMobile = false;

vi.mock("@clerk/react", () => ({
  useAuth: () => ({ getToken: mockGetToken }),
  useUser: () => ({ user: null, isLoaded: true }),
}));
vi.mock("@/components/admin/account-panel", () => ({
  AccountPanel: () => <div data-testid="account-panel" />,
}));
vi.mock("@/utils/admin-api", () => ({
  listUsers: mockListUsers,
  inviteUser: mockInviteUser,
}));
vi.mock("@/hooks/use-media-query", () => ({
  useMediaQuery: () => mockIsMobile,
}));
vi.mock("framer-motion", () => ({
  AnimatePresence: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
  motion: {
    div: ({ children }: React.HTMLAttributes<HTMLDivElement>) => (
      <div>{children}</div>
    ),
    aside: ({ children }: React.HTMLAttributes<HTMLElement>) => (
      <aside>{children}</aside>
    ),
    button: ({
      children,
      whileTap: _wt,
      animate: _a,
      transition: _tr,
      initial: _i,
      ...rest
    }: React.ButtonHTMLAttributes<HTMLButtonElement> & {
      [key: string]: unknown;
    }) => <button {...rest}>{children}</button>,
  },
}));
vi.mock("@heroui/modal", () => ({
  Modal: ({
    children,
    isOpen,
  }: {
    children: React.ReactNode;
    isOpen: boolean;
  }) => (isOpen ? <div data-testid="modal">{children}</div> : null),
  ModalContent: ({
    children,
  }: {
    children: (onClose: () => void) => React.ReactNode;
  }) => <>{children(() => {})}</>,
  ModalHeader: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
  ModalBody: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));

vi.mock("@heroui/input", () => ({
  Input: ({
    label,
    value,
    onValueChange,
    isInvalid,
    errorMessage,
    isDisabled,
  }: {
    label: string;
    value: string;
    onValueChange?: (v: string) => void;
    isInvalid?: boolean;
    errorMessage?: string;
    isDisabled?: boolean;
  }) => (
    <div>
      <input
        aria-label={label}
        value={value ?? ""}
        onChange={(e) => onValueChange?.(e.target.value)}
        aria-invalid={isInvalid}
        disabled={isDisabled}
      />
      {isInvalid && errorMessage && <span role="alert">{errorMessage}</span>}
    </div>
  ),
}));
vi.mock("@heroui/table", () => ({
  Table: ({
    children,
  }: {
    children: React.ReactNode;
    "aria-label"?: string;
  }) => <table>{children}</table>,
  TableHeader: ({ children }: { children: React.ReactNode }) => (
    <thead>
      <tr>{children}</tr>
    </thead>
  ),
  TableColumn: ({ children }: { children: React.ReactNode }) => (
    <th>{children}</th>
  ),
  TableBody: ({ children }: { children: React.ReactNode }) => (
    <tbody>{children}</tbody>
  ),
  TableRow: ({ children }: { children: React.ReactNode }) => (
    <tr>{children}</tr>
  ),
  TableCell: ({ children }: { children: React.ReactNode }) => (
    <td>{children}</td>
  ),
}));
vi.mock("@/components/m3/linear-progress", () => ({
  LinearProgress: ({ visible }: { visible: boolean }) => (
    <div data-testid="linear-progress" data-visible={visible} />
  ),
}));
vi.mock("@/components/m3/snackbar", () => ({
  M3Snackbar: ({ message }: { message: string | null }) =>
    message ? <div role="status">{message}</div> : null,
}));
vi.mock("@/lib/gtag", () => ({ event: vi.fn(), exception: vi.fn() }));
vi.mock("@/components/m3/bottom-sheet", () => ({
  BottomSheet: ({
    children,
    isOpen,
  }: {
    children: React.ReactNode;
    isOpen: boolean;
  }) => (isOpen ? <div data-testid="bottom-sheet">{children}</div> : null),
}));

import {
  act,
  render,
  screen,
  fireEvent,
  waitFor,
} from "@testing-library/react";
import AdminUsersPage from "@/pages/admin/users";
import { exception } from "@/lib/gtag";
import { AdminProgressProvider } from "@/contexts/admin-progress-context";
import { AdminProgressSlot } from "@/components/admin/admin-progress-slot";

function renderWithProgressSlot() {
  return render(
    <AdminProgressProvider>
      <AdminProgressSlot />
      <AdminUsersPage />
    </AdminProgressProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mockGetToken.mockResolvedValue("fake-token");
  mockListUsers.mockResolvedValue([]);
  mockInviteUser.mockResolvedValue(undefined);
  mockIsMobile = false;
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  });
});

describe("AdminUsersPage — OAK-59", () => {
  it("renders a level-1 page heading", async () => {
    render(<AdminUsersPage />);
    expect(
      await screen.findByRole("heading", { level: 1, name: /users/i }),
    ).toBeInTheDocument();
  });

  it("shows skeleton rows in the Team list until the first load resolves", async () => {
    let resolveUsers = (_: unknown) => {};
    mockListUsers.mockImplementationOnce(
      () => new Promise((resolve) => (resolveUsers = resolve)),
    );
    render(<AdminUsersPage />);
    await waitFor(() => expect(mockListUsers).toHaveBeenCalledTimes(1));

    expect(
      screen.getByRole("status", { name: "Loading team members" }),
    ).toBeInTheDocument();

    await act(async () =>
      resolveUsers([
        {
          id: "u1",
          email: "test@zoo.org",
          firstName: "Test",
          lastName: "User",
          lastSignInAt: 1000000,
        },
      ]),
    );
    await waitFor(() =>
      expect(
        screen.queryByRole("status", { name: "Loading team members" }),
      ).not.toBeInTheDocument(),
    );
    expect(screen.getByText("test@zoo.org")).toBeInTheDocument();
  });

  it("reports post-load refreshes through the shared slot, not inline", async () => {
    mockListUsers.mockResolvedValueOnce([
      {
        id: "u1",
        email: "test@zoo.org",
        firstName: "Test",
        lastName: "User",
        lastSignInAt: 1000000,
      },
    ]);
    renderWithProgressSlot();
    await screen.findByText("test@zoo.org");
    expect(screen.getByTestId("linear-progress")).toHaveAttribute(
      "data-visible",
      "false",
    );

    mockListUsers.mockReturnValueOnce(new Promise(() => {}));
    fireEvent.click(screen.getByRole("button", { name: /invite/i }));
    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: "new@zoo.org" },
    });
    fireEvent.click(screen.getByRole("button", { name: /send invite/i }));
    await waitFor(() =>
      expect(screen.getAllByTestId("linear-progress")[0]).toHaveAttribute(
        "data-visible",
        "true",
      ),
    );
  });

  it("renders user list from mocked listUsers", async () => {
    mockListUsers.mockResolvedValueOnce([
      {
        id: "u1",
        email: "test@zoo.org",
        firstName: "Test",
        lastName: "User",
        lastSignInAt: 1000000,
      },
    ]);
    render(<AdminUsersPage />);
    await waitFor(() =>
      expect(screen.getByText("test@zoo.org")).toBeInTheDocument(),
    );
  });

  it('"Invite User" button opens invite modal', async () => {
    render(<AdminUsersPage />);
    await waitFor(() => expect(mockListUsers).toHaveBeenCalled());
    fireEvent.click(screen.getByRole("button", { name: /invite/i }));
    expect(screen.getByTestId("modal")).toBeInTheDocument();
  });

  it("submitting invite calls inviteUser with correct email", async () => {
    render(<AdminUsersPage />);
    await waitFor(() => expect(mockListUsers).toHaveBeenCalled());
    fireEvent.click(screen.getByRole("button", { name: /invite/i }));
    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: "new@zoo.org" },
    });
    fireEvent.click(screen.getByRole("button", { name: /send invite/i }));
    await waitFor(() =>
      expect(mockInviteUser).toHaveBeenCalledWith("fake-token", "new@zoo.org"),
    );
  });

  it("success snackbar appears after successful invite", async () => {
    mockInviteUser.mockResolvedValueOnce(undefined);
    render(<AdminUsersPage />);
    await waitFor(() => expect(mockListUsers).toHaveBeenCalled());
    fireEvent.click(screen.getByRole("button", { name: /invite/i }));
    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: "new@zoo.org" },
    });
    fireEvent.click(screen.getByRole("button", { name: /send invite/i }));
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent(
        "Invite sent to new@zoo.org",
      ),
    );

    const { event } = await import("@/lib/gtag");
    expect(vi.mocked(event)).toHaveBeenCalledWith("user_invited", {});
  });

  it("shows a plain-language error inside the modal and reports failed invites", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mockInviteUser.mockRejectedValueOnce(
      new Error("That email is already invited"),
    );
    render(<AdminUsersPage />);
    await waitFor(() => expect(mockListUsers).toHaveBeenCalled());
    fireEvent.click(screen.getByRole("button", { name: /invite/i }));
    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: "existing@zoo.org" },
    });
    fireEvent.click(screen.getByRole("button", { name: /send invite/i }));
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(
        "The invitation could not be sent. Please try again.",
      ),
    );
    expect(
      screen.queryByText(/That email is already invited/),
    ).not.toBeInTheDocument();
    expect(screen.getByTestId("modal")).toBeInTheDocument();
    expect(exception).toHaveBeenCalledWith(
      expect.objectContaining({
        description: expect.stringContaining("invite user"),
        fatal: false,
      }),
    );
    consoleSpy.mockRestore();
  });

  it("shows the friendly pending-invitation message from the API", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mockInviteUser.mockRejectedValueOnce(
      new Error("This email already has a pending invitation"),
    );
    render(<AdminUsersPage />);
    await waitFor(() => expect(mockListUsers).toHaveBeenCalled());
    fireEvent.click(screen.getByRole("button", { name: /invite/i }));
    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: "pending@zoo.org" },
    });
    fireEvent.click(screen.getByRole("button", { name: /send invite/i }));
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(
        "This email already has a pending invitation",
      ),
    );
    consoleSpy.mockRestore();
  });

  it("shows a plain-language inline error with retry and reports load failures", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mockListUsers.mockRejectedValueOnce(new Error("Request failed (404)"));
    render(<AdminUsersPage />);
    await waitFor(() =>
      expect(
        screen.getByText(
          "There was a problem loading users. Please try again.",
        ),
      ).toBeInTheDocument(),
    );
    expect(
      screen.queryByText(/Request failed \(404\)/),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /retry/i })).toBeInTheDocument();
    expect(exception).toHaveBeenCalledWith(
      expect.objectContaining({
        description: expect.stringContaining("load users"),
        fatal: false,
      }),
    );
    consoleSpy.mockRestore();
  });
});
