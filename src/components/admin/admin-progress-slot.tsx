import { LinearProgress } from "@/components/m3/linear-progress";
import { useAdminProgressState } from "@/contexts/admin-progress-context";

/**
 * Single admin progress bar, overlaid at the top edge of the scrolling main
 * area. The zero-height sticky wrapper keeps it from shifting page layout.
 */
export function AdminProgressSlot() {
  const { isBusy } = useAdminProgressState();
  return (
    <div
      data-testid="admin-progress-slot"
      className="sticky top-0 z-30 h-0 w-full pointer-events-none"
    >
      <LinearProgress
        visible={isBusy}
        className="absolute inset-x-0 top-0 w-full"
      />
    </div>
  );
}
