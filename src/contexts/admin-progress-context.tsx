import { createContext, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";

interface AdminProgressContextValue {
  isBusy: boolean;
  setBusy: (busy: boolean) => void;
}

const AdminProgressContext = createContext<AdminProgressContextValue>({
  isBusy: false,
  setBusy: () => {},
});

export function AdminProgressProvider({ children }: { children: ReactNode }) {
  const [isBusy, setIsBusy] = useState(false);
  const value = useMemo(() => ({ isBusy, setBusy: setIsBusy }), [isBusy]);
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
  const { setBusy } = useContext(AdminProgressContext);
  useEffect(() => {
    setBusy(isBusy);
    return () => {
      if (isBusy) setBusy(false);
    };
  }, [isBusy, setBusy]);
}
