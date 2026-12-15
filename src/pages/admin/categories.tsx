import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@clerk/react";
import {
  getCategories,
  toggleWildcardEligible,
  clearCategoriesCache,
} from "@/utils/categories";
import type { Category } from "@/utils/categories";
import { useAdminFiltersContext } from "@/contexts/admin-filters-context";
import { M3Button } from "@/components/m3/button";
import { LoadingSkeleton } from "@/components/loading-skeleton";
import { M3Snackbar } from "@/components/m3/snackbar";
import { useAdminProgress } from "@/contexts/admin-progress-context";
import { CategoryEditSheet } from "@/components/admin/category-edit-sheet";
import { Switch } from "@heroui/switch";
import { Plus, Pencil, Tag } from "lucide-react";
import { event } from "@/lib/gtag";
import { reportError } from "@/lib/errors";

export default function AdminCategoriesPage() {
  const { getToken } = useAuth();
  const { bumpCategoryRefreshKey } = useAdminFiltersContext();

  const [categories, setCategories] = useState<Category[]>([]);
  const [isPending, setIsPending] = useState(false);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [togglingIds, setTogglingIds] = useState<Set<string>>(new Set());
  const [snackbarMessage, setSnackbarMessage] = useState<string | null>(null);
  const [editSheetOpen, setEditSheetOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Category | null>(null);
  const [editMode, setEditMode] = useState<"create" | "edit">("create");

  const fetchCategories = useCallback(async () => {
    setIsPending(true);
    setLoadError(null);
    try {
      clearCategoriesCache();
      const data = await getCategories();
      setCategories(data);
      setHasLoaded(true);
    } catch (err) {
      reportError(err, "load categories");
      setLoadError("There was a problem loading categories. Please try again.");
    } finally {
      setIsPending(false);
    }
  }, []);

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  const showSkeleton = !hasLoaded && !loadError;
  useAdminProgress((isPending && hasLoaded) || togglingIds.size > 0);

  // One write per category at a time, so a late failure cannot undo a later one.
  const handleToggleWildcard = async (cat: Category) => {
    if (togglingIds.has(cat.id)) return;
    setTogglingIds((prev) => new Set(prev).add(cat.id));
    const newValue = !cat.isWildcardEligible;
    setCategories((prev) =>
      prev.map((c) =>
        c.id === cat.id ? { ...c, isWildcardEligible: newValue } : c,
      ),
    );
    try {
      await toggleWildcardEligible(cat.id, newValue, getToken);
      event("category_wildcard_toggled", {
        category_id: cat.id,
        wildcard_eligible: newValue,
      });
      bumpCategoryRefreshKey();
    } catch (err) {
      reportError(err, "toggle wildcard eligibility");
      setCategories((prev) =>
        prev.map((c) =>
          c.id === cat.id
            ? { ...c, isWildcardEligible: cat.isWildcardEligible }
            : c,
        ),
      );
      setSnackbarMessage("Failed to update wildcard eligibility.");
    } finally {
      setTogglingIds((prev) => {
        const next = new Set(prev);
        next.delete(cat.id);
        return next;
      });
    }
  };

  const handleSaved = useCallback(() => {
    fetchCategories();
    bumpCategoryRefreshKey();
  }, [fetchCategories, bumpCategoryRefreshKey]);

  const openCreateSheet = () => {
    setEditTarget(null);
    setEditMode("create");
    setEditSheetOpen(true);
  };

  const openEditSheet = (cat: Category) => {
    setEditTarget(cat);
    setEditMode("edit");
    setEditSheetOpen(true);
  };

  return (
    <div>
      <div
        className="flex items-center justify-between mb-4"
        style={{ minHeight: "2rem" }}
      >
        <h1
          className="text-headline-large"
          style={{ color: "var(--md-sys-color-on-surface)" }}
        >
          Categories
          {!isPending && categories.length > 0 && (
            <span
              className="text-title-medium ml-2"
              style={{ color: "var(--md-sys-color-on-surface-variant)" }}
            >
              · {categories.length}
            </span>
          )}
        </h1>
        <div className="hidden lg:block">
          <M3Button
            variant="tonal"
            color="primary"
            onPress={openCreateSheet}
            className="min-h-11"
            startContent={<Plus size={15} />}
          >
            Add Category
          </M3Button>
        </div>
      </div>

      {showSkeleton && (
        <LoadingSkeleton
          label="Loading categories"
          rows={4}
          rowClassName="h-16 w-full rounded-2xl"
        />
      )}

      {!showSkeleton && loadError && !isPending && (
        <div
          className="rounded-2xl p-4 flex items-center justify-between"
          style={{
            background: "var(--md-sys-color-error-container)",
            color: "var(--md-sys-color-on-error-container)",
          }}
        >
          <p className="text-body-medium">{loadError}</p>
          <button
            onClick={fetchCategories}
            className="text-label-large hover:opacity-80 transition-opacity ml-4"
          >
            Retry
          </button>
        </div>
      )}

      {!showSkeleton && !loadError && !isPending && categories.length === 0 && (
        <p
          className="text-body-medium py-6 text-center"
          style={{ color: "var(--md-sys-color-on-surface-variant)" }}
        >
          No categories yet.
        </p>
      )}

      {!showSkeleton && categories.length > 0 && (
        <div
          data-tutorial-id="categories-table"
          className="rounded-3xl border overflow-hidden"
          style={{
            background: "var(--md-sys-color-surface)",
            borderColor: "var(--md-sys-color-outline-variant)",
          }}
        >
          {/* Header row */}
          <div
            className="hidden lg:grid grid-cols-[1fr_180px_120px_48px] gap-4 px-5 py-2.5 border-b"
            style={{
              borderColor: "var(--md-sys-color-outline-variant)",
              background: "var(--md-sys-color-surface-variant)",
            }}
          >
            <span
              className="text-label-medium"
              style={{ color: "var(--md-sys-color-on-surface-variant)" }}
            >
              Display Name
            </span>
            <span
              className="text-label-medium"
              style={{ color: "var(--md-sys-color-on-surface-variant)" }}
            >
              Category ID
            </span>
            <span
              className="text-label-medium"
              style={{ color: "var(--md-sys-color-on-surface-variant)" }}
            >
              Wildcard
            </span>
            <span />
          </div>

          {categories.map((cat, i) => (
            <div
              key={cat.id}
              className="flex lg:grid lg:grid-cols-[1fr_180px_120px_48px] items-center gap-4 px-5 py-4"
              style={
                i < categories.length - 1
                  ? {
                      borderBottom:
                        "1px solid var(--md-sys-color-outline-variant)",
                    }
                  : undefined
              }
            >
              {/* Display name */}
              <div className="flex-1 min-w-0 flex items-center gap-2">
                <span
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-body-medium truncate"
                  style={{
                    background: "var(--md-sys-color-primary-container)",
                    color: "var(--md-sys-color-on-primary-container)",
                  }}
                >
                  <Tag size={12} className="shrink-0" />
                  {cat.displayName}
                </span>
              </div>

              {/* Category ID */}
              <div className="hidden lg:block">
                <code
                  className="inline-flex items-center px-2.5 py-1 rounded-lg text-body-medium font-mono"
                  style={{
                    background: "var(--md-sys-color-surface-variant)",
                    color: "var(--md-sys-color-on-surface-variant)",
                  }}
                >
                  {cat.name}
                </code>
              </div>

              {/* Wildcard toggle */}
              <div className="shrink-0">
                <Switch
                  {...(i === 0
                    ? { "data-tutorial-id": "wildcard-toggle" }
                    : {})}
                  aria-label={`${cat.displayName} wildcard eligible`}
                  isDisabled={togglingIds.has(cat.id)}
                  isSelected={cat.isWildcardEligible ?? false}
                  onValueChange={() => handleToggleWildcard(cat)}
                  size="sm"
                />
              </div>

              {/* Edit button */}
              <div className="shrink-0 flex justify-end">
                <button
                  onClick={() => openEditSheet(cat)}
                  aria-label={`Edit ${cat.displayName}`}
                  className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl p-2 transition-opacity hover:opacity-70"
                  style={{ color: "var(--md-sys-color-primary)" }}
                >
                  <Pencil size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Mobile FAB */}
      <button
        onClick={openCreateSheet}
        className="fixed bottom-6 right-6 z-20 lg:hidden w-14 h-14 rounded-2xl flex items-center justify-center shadow-elevation-3"
        style={{
          background: "var(--md-sys-color-primary-container)",
          color: "var(--md-sys-color-on-primary-container)",
        }}
        aria-label="Add category"
      >
        <Plus size={24} />
      </button>

      <CategoryEditSheet
        mode={editMode}
        category={editTarget ?? undefined}
        isOpen={editSheetOpen}
        onClose={() => setEditSheetOpen(false)}
        onSaved={handleSaved}
        onError={setSnackbarMessage}
      />

      <M3Snackbar
        message={snackbarMessage}
        onDismiss={() => setSnackbarMessage(null)}
      />
    </div>
  );
}
