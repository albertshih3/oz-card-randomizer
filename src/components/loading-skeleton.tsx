import { ReactNode } from "react";
import { Skeleton } from "@heroui/skeleton";
import clsx from "clsx";

export interface SkeletonBar {
  className?: string;
}

export interface LoadingSkeletonProps {
  /** Accessible loading label, e.g. "Loading cards". Omit when an ancestor announces loading. */
  label?: string;
  /** Bars rendered top to bottom inside the panel. Defaults to `rows` uniform bars. */
  bars?: SkeletonBar[];
  rows?: number;
  rowClassName?: string;
  /** Draw the rounded panel frame around the bars (default true). */
  panel?: boolean;
  className?: string;
  /** Custom aria-hidden contents inside the panel (replaces `bars`). */
  children?: ReactNode;
}

export const SKELETON_PANEL_CLASS =
  "rounded-[28px] border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface)] p-4";

export function LoadingSkeleton({
  label,
  bars,
  rows = 3,
  rowClassName = "h-12 w-full rounded-2xl",
  panel = true,
  className,
  children,
}: LoadingSkeletonProps) {
  const barList =
    bars ?? Array.from({ length: rows }, () => ({ className: rowClassName }));

  return (
    <div
      role={label ? "status" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      data-testid="loading-skeleton"
      className={clsx("space-y-3", panel && SKELETON_PANEL_CLASS, className)}
    >
      {children ? (
        <div aria-hidden="true" className="space-y-3">
          {children}
        </div>
      ) : (
        <div aria-hidden="true" className="space-y-3">
          {barList.map((bar, index) => (
            <Skeleton key={index} className={bar.className} />
          ))}
        </div>
      )}
    </div>
  );
}
