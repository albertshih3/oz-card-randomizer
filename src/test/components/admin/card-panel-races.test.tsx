import {
  act,
  render,
  screen,
  waitFor,
  fireEvent,
  within,
} from "@testing-library/react";

const { readCollections, updateDoc, filters, mediaState } = vi.hoisted(() => ({
  readCollections: vi.fn(),
  updateDoc: vi.fn(),
  filters: {
    selectedCategory: "a",
    viewMode: "list" as "table" | "grid" | "list",
    searchQuery: "",
    statusFilter: "all" as "all" | "active" | "inactive",
  },
  mediaState: { isMobile: false },
}));

vi.mock("@/hooks/use-media-query", () => ({
  useMediaQuery: () => mediaState.isMobile,
}));

vi.mock("@/utils/cards", () => ({ readCollections }));
vi.mock("@/utils/categories", () => ({
  getCategories: vi.fn().mockResolvedValue([]),
}));
vi.mock("firebase/firestore", () => ({ updateDoc, doc: vi.fn(() => ({})) }));
vi.mock("@/lib/firebase", () => ({ db: {} }));
vi.mock("@/lib/firebase-auth", () => ({
  ensureFirebaseAuth: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("@clerk/react", () => ({
  useAuth: () => ({ getToken: vi.fn() }),
}));
vi.mock("@/components/admin/card-edit-sheet", () => ({
  CardEditSheet: () => null,
}));
vi.mock("@/components/m3/linear-progress", () => ({
  LinearProgress: ({ visible }: { visible: boolean }) => (
    <div data-testid="linear-progress" data-visible={visible} />
  ),
}));
vi.mock("@/contexts/admin-filters-context", () => ({
  useAdminFiltersContext: () => ({
    filters: { ...filters },
    setViewMode: vi.fn(),
    setSearchQuery: vi.fn(),
    setStatusFilter: vi.fn(),
  }),
}));

import { CardPanel } from "@/components/admin/card-panel";
import { AdminProgressProvider } from "@/contexts/admin-progress-context";
import { AdminProgressSlot } from "@/components/admin/admin-progress-slot";

function renderWithProgressSlot() {
  return render(
    <AdminProgressProvider>
      <AdminProgressSlot />
      <CardPanel />
    </AdminProgressProvider>,
  );
}

const card = (name: string, active = true) => ({
  id: name,
  name,
  number: "1",
  collection: "a",
  active,
});
const result = (...cards: ReturnType<typeof card>[]) => ({
  byCollection: { a: cards },
  malformed: 0,
});

describe("CardPanel data races", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    filters.selectedCategory = "a";
    filters.viewMode = "list";
    filters.searchQuery = "";
    filters.statusFilter = "all";
    mediaState.isMobile = false;
  });

  it("uses M3 on-surface-variant for the search placeholder and table headers", async () => {
    filters.viewMode = "table";
    readCollections.mockResolvedValueOnce(result(card("Lion")));
    render(<CardPanel />);

    const search = screen.getByLabelText("Search cards");
    expect(search).toHaveClass(
      "placeholder:text-[var(--md-sys-color-on-surface-variant)]",
    );
    const header = await screen.findByRole("columnheader", { name: /name/i });
    expect(header).toHaveClass("text-[var(--md-sys-color-on-surface-variant)]");
  });

  it("renders a level-1 page heading", async () => {
    readCollections.mockResolvedValueOnce(result());
    render(<CardPanel />);
    expect(
      screen.getByRole("heading", { level: 1, name: /cards/i }),
    ).toBeInTheDocument();
  });

  it("ignores a slow response for a category no longer selected", async () => {
    let resolveFirst = (_: unknown) => {};
    readCollections.mockImplementationOnce(
      () => new Promise((resolve) => (resolveFirst = resolve)),
    );
    readCollections.mockResolvedValueOnce(result(card("Current")));

    const { rerender } = render(<CardPanel />);
    await waitFor(() => expect(readCollections).toHaveBeenCalledTimes(1));

    filters.selectedCategory = "b";
    rerender(<CardPanel />);
    expect(await screen.findByText("Current")).toBeInTheDocument();

    await act(async () => resolveFirst(result(card("Stale"))));
    expect(screen.queryByText("Stale")).not.toBeInTheDocument();
    expect(screen.getByText("Current")).toBeInTheDocument();
  });

  it("shows a retryable error rather than an empty catalog", async () => {
    readCollections.mockRejectedValueOnce(new Error("offline"));
    readCollections.mockResolvedValueOnce(result(card("Recovered")));
    render(<CardPanel />);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Failed to load cards.",
    );
    expect(screen.queryByText(/0 cards/)).not.toBeInTheDocument();
    expect(screen.queryByText("No cards yet.")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByText("Recovered")).toBeInTheDocument();
  });

  it("distinguishes an empty catalog", async () => {
    readCollections.mockResolvedValueOnce(result());
    render(<CardPanel />);
    expect(await screen.findByText("No cards yet.")).toBeInTheDocument();
  });

  it("shows skeleton rows and no '0 cards' count while the first load is pending", async () => {
    let resolveLoad = (_: unknown) => {};
    readCollections.mockImplementationOnce(
      () => new Promise((resolve) => (resolveLoad = resolve)),
    );
    render(<CardPanel />);
    await waitFor(() => expect(readCollections).toHaveBeenCalledTimes(1));

    expect(
      screen.getByRole("status", { name: "Loading cards" }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/0 cards/)).not.toBeInTheDocument();

    await act(async () => resolveLoad(result(card("Lion"))));
    await waitFor(() =>
      expect(
        screen.queryByRole("status", { name: "Loading cards" }),
      ).not.toBeInTheDocument(),
    );
    expect(screen.getByText(/1 card/)).toBeInTheDocument();
    expect(screen.getByText("Lion")).toBeInTheDocument();
  });

  it("reports category refreshes through the shared progress slot, not inline", async () => {
    readCollections.mockResolvedValueOnce(result(card("Lion")));
    const view = renderWithProgressSlot();
    await screen.findByText("Lion");
    expect(screen.getByTestId("linear-progress")).toHaveAttribute(
      "data-visible",
      "false",
    );

    let resolveNext = (_: unknown) => {};
    readCollections.mockImplementationOnce(
      () => new Promise((resolve) => (resolveNext = resolve)),
    );
    filters.selectedCategory = "b";
    view.rerender(
      <AdminProgressProvider>
        <AdminProgressSlot />
        <CardPanel />
      </AdminProgressProvider>,
    );
    await waitFor(() =>
      expect(screen.getByTestId("linear-progress")).toHaveAttribute(
        "data-visible",
        "true",
      ),
    );

    await act(async () => resolveNext(result(card("Tiger"))));
    await waitFor(() =>
      expect(screen.getByTestId("linear-progress")).toHaveAttribute(
        "data-visible",
        "false",
      ),
    );
  });

  it("defaults the mobile list to Number ascending and shares an explicit sort with the table", async () => {
    mediaState.isMobile = true;
    const zebra = { ...card("Zebra"), id: "z", number: "2" };
    const aardvark = { ...card("Aardvark"), id: "a", number: "10" };
    const lion = { ...card("Lion"), id: "l", number: "1" };
    readCollections.mockResolvedValueOnce(result(zebra, aardvark, lion));
    const view = render(<CardPanel />);

    const editButtons = () => screen.getAllByRole("button", { name: /^Edit / });
    const names = () =>
      editButtons().map((button) => button.getAttribute("aria-label"));

    await screen.findByText("Zebra");
    // List opens by Number ascending, as on main, and the control shows it.
    expect(names()).toEqual(["Edit Lion", "Edit Zebra", "Edit Aardvark"]);

    const select = screen.getByRole("combobox", {
      name: /sort by/i,
    }) as HTMLSelectElement;
    expect(select.value).toBe("number");
    expect(select).toHaveClass("text-body-large");
    expect(
      within(select)
        .getAllByRole("option")
        .map((option) => option.textContent),
    ).toEqual(["Name", "Number", "Collection", "Active"]);

    fireEvent.change(select, { target: { value: "name" } });
    expect(names()).toEqual(["Edit Aardvark", "Edit Lion", "Edit Zebra"]);

    fireEvent.click(screen.getByRole("button", { name: "Sort descending" }));
    expect(names()).toEqual(["Edit Zebra", "Edit Lion", "Edit Aardvark"]);
    expect(
      screen.getByRole("button", { name: "Sort ascending" }),
    ).toBeInTheDocument();

    // The explicit sort carries over when switching to the table view.
    mediaState.isMobile = false;
    filters.viewMode = "table";
    view.rerender(<CardPanel />);
    await screen.findByRole("columnheader", { name: /name/i });
    await waitFor(() =>
      expect(names()).toEqual(["Edit Zebra", "Edit Lion", "Edit Aardvark"]),
    );
  });

  it("opens the desktop table sorted by Name ascending and shares a header sort with the mobile list", async () => {
    filters.viewMode = "table";
    const zebra = { ...card("Zebra"), id: "z", number: "2" };
    const aardvark = { ...card("Aardvark"), id: "a", number: "10" };
    const lion = { ...card("Lion"), id: "l", number: "1" };
    readCollections.mockResolvedValueOnce(result(zebra, aardvark, lion));
    const view = render(<CardPanel />);

    const names = () =>
      screen
        .getAllByRole("button", { name: /^Edit / })
        .map((button) => button.getAttribute("aria-label"));

    await screen.findByRole("columnheader", { name: /name/i });
    expect(names()).toEqual(["Edit Aardvark", "Edit Lion", "Edit Zebra"]);

    fireEvent.click(screen.getByRole("columnheader", { name: /number/i }));
    await waitFor(() =>
      expect(names()).toEqual(["Edit Lion", "Edit Zebra", "Edit Aardvark"]),
    );

    mediaState.isMobile = true;
    filters.viewMode = "list";
    view.rerender(<CardPanel />);
    const select = (await screen.findByRole("combobox", {
      name: /sort by/i,
    })) as HTMLSelectElement;
    expect(select.value).toBe("number");
  });

  it("sorts legacy integer and non-numeric card numbers with non-numeric last and name tie-breaks", async () => {
    mediaState.isMobile = true;
    const special = { ...card("Special"), id: "special", number: "Special" };
    const beta7 = {
      ...card("Beta"),
      id: "beta7",
      number: 7 as unknown as string,
    };
    const ten = { ...card("Ten"), id: "ten", number: "10" };
    const alpha7 = {
      ...card("Alpha"),
      id: "alpha7",
      number: 7 as unknown as string,
    };
    readCollections.mockResolvedValueOnce(result(special, beta7, ten, alpha7));
    render(<CardPanel />);

    const names = () =>
      screen
        .getAllByRole("button", { name: /^Edit / })
        .map((button) => button.getAttribute("aria-label"));

    await screen.findByText("Special");
    expect(names()).toEqual([
      "Edit Alpha",
      "Edit Beta",
      "Edit Ten",
      "Edit Special",
    ]);
  });

  it("tie-breaks active sorts by card name", async () => {
    mediaState.isMobile = true;
    const zebra = { ...card("Zebra", true), id: "z", number: "5" };
    const aardvark = { ...card("Aardvark", true), id: "a", number: "6" };
    const monkey = { ...card("Monkey", false), id: "m", number: "1" };
    readCollections.mockResolvedValueOnce(result(zebra, aardvark, monkey));
    render(<CardPanel />);

    await screen.findByText("Zebra");
    fireEvent.change(screen.getByRole("combobox", { name: /sort by/i }), {
      target: { value: "active" },
    });
    expect(
      screen
        .getAllByRole("button", { name: /^Edit / })
        .map((button) => button.getAttribute("aria-label")),
    ).toEqual(["Edit Aardvark", "Edit Zebra", "Edit Monkey"]);
  });

  it("keeps the mobile sort control hidden on desktop", async () => {
    readCollections.mockResolvedValueOnce(result(card("Lion")));
    render(<CardPanel />);
    await screen.findByText("Lion");
    expect(
      screen.queryByRole("combobox", { name: /sort by/i }),
    ).not.toBeInTheDocument();
  });

  it("allows one write per card until it finishes", async () => {
    readCollections.mockResolvedValueOnce(result(card("Lion")));
    let finishWrite = () => {};
    updateDoc.mockImplementationOnce(
      () => new Promise<void>((resolve) => (finishWrite = resolve)),
    );
    render(<CardPanel />);

    const toggle = await screen.findByRole("switch", { name: "Lion active" });
    fireEvent.click(toggle);
    await waitFor(() => expect(updateDoc).toHaveBeenCalledTimes(1));
    fireEvent.click(toggle);
    expect(updateDoc).toHaveBeenCalledTimes(1);

    await act(async () => finishWrite());
    expect(toggle).not.toBeChecked();
  });
});
