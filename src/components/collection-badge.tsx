import clsx from "clsx";
import { COLLECTION_COLORS } from "@/constants/collections";
import { normalizeCategoryId } from "@/utils/validation";

interface CollectionBadgeProps {
  collection: string; // ID
  name: string; // Display Name
  className?: string;
}

export const CollectionBadge = ({
  collection,
  name,
  className,
}: CollectionBadgeProps) => {
  // Legacy cards store the display name; both forms normalise to the same key.
  const normalizedId = normalizeCategoryId(collection);

  const colorClass =
    COLLECTION_COLORS[normalizedId] || "bg-primary/10 text-primary";

  return (
    <span
      className={clsx(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-label-medium",
        colorClass,
        className,
      )}
    >
      {name}
    </span>
  );
};
