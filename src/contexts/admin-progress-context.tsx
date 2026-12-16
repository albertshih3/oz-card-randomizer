import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useState,
} from "react";
import type { ReactNode } from "react";

interface AdminProgressContextValue {
  isBusy: boolean;
  report: (id: string, busy: boolean) => void;
}

const AdminProgressContext = createContext<AdminProgressContextValue>({
  isBusy: false,
  report: () => {},
});

export function AdminProgressProvider({ children }: { children: ReactNode }) {
  const [reporters, setReporters] = useState<Set<string>>(() => new Set());
  const report = useCallback((id: string, busy: boolean) => {
    setReporters((prev) => {
      if (prev.has(id) === busy) return prev;
      const next = new Set(prev);
      if (busy) next.add(id);
      else next.delete(id);
      return next;
    });
  }, []);
  const value = useMemo(
    () => ({ isBusy: reporters.size > 0, report }),
    [reporters, report],
  );
  return (
    <AdminProgressContext.Provider value={value}>
      {children}
    </AdminProgressContext.Provider>
  );
}

export function useAdminProgressState(): AdminProgressContextValue {
  return useContext(AdminProgressContext);
}

/**
 * Report background work from an admin page. The shared slot in AdminLayout
 * renders the bar; leaving the page clears it.
 */
export function useAdminProgress(isBusy: boolean): void {
  const { report } = useContext(AdminProgressContext);
  const id = useId();
  useEffect(() => {
    report(id, isBusy);
    return () => report(id, false);
  }, [id, isBusy, report]);
}
