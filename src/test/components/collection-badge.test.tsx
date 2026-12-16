import { render, screen } from "@testing-library/react";
import { CollectionBadge } from "@/components/collection-badge";

describe("CollectionBadge", () => {
  it("resolves a legacy display-name id to its collection colour", () => {
    render(<CollectionBadge collection="African Savanna" name="Savanna" />);

    const badge = screen.getByText("Savanna");
    expect(badge).toHaveClass("bg-lime-400", "text-black");
    expect(badge).not.toHaveClass("bg-primary/10");
  });

  it("falls back to the primary container for an unknown collection", () => {
    render(<CollectionBadge collection="Not A Set" name="Unknown" />);

    expect(screen.getByText("Unknown")).toHaveClass("bg-primary/10");
  });
});
