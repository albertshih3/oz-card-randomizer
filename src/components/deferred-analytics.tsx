import { useEffect, useState } from "react";
import { Analytics } from "@vercel/analytics/react";

/** Mounts Vercel Analytics only once the browser is idle after first paint. */
export function DeferredAnalytics() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const enable = () => {
      if (!cancelled) setReady(true);
    };
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(enable, { timeout: 2000 });
      return () => {
        cancelled = true;
        window.cancelIdleCallback?.(id);
      };
    }
    const timer = window.setTimeout(enable, 1);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);

  return ready ? <Analytics /> : null;
}
