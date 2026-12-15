import { render, screen } from "@testing-library/react";

vi.mock("@heroui/skeleton", () => ({
  Skeleton: ({ className }: { className?: string }) => (
    <div className={className} data-testid="skeleton" />
  ),
}));

import { LoadingSkeleton } from "@/components/loading-skeleton";

describe("LoadingSkeleton", () => {
  it("renders an accessible status panel with hidden bars", () => {
    render(
      <LoadingSkeleton
        label="Loading cards"
        bars={[
          { className: "h-12 w-full rounded-2xl" },
          { className: "h-20 w-full rounded-3xl" },
        ]}
      />,
    );

    const status = screen.getByRole("status", { name: "Loading cards" });
    expect(status).toHaveClass(
      "rounded-[28px]",
      "border-[var(--md-sys-color-outline-variant)]",
      "bg-[var(--md-sys-color-surface)]",
      "p-4",
    );
    const bars = screen.getAllByTestId("skeleton")[0].parentElement;
    expect(bars).toHaveAttribute("aria-hidden", "true");
    expect(screen.getAllByTestId("skeleton")).toHaveLength(2);
  });

  it("supports uniform rows and omitting the panel frame", () => {
    render(
      <LoadingSkeleton label="Loading categories" rows={3} panel={false} />,
    );

    const status = screen.getByRole("status", { name: "Loading categories" });
    expect(status).not.toHaveClass("rounded-[28px]");
    expect(screen.getAllByTestId("skeleton")).toHaveLength(3);
  });
});
