import { useEffect, useState } from "react";
import { Analytics } from "@vercel/analytics/react";
import { whenIdle } from "@/lib/idle";

/** Mounts Vercel Analytics only once the browser is idle after first paint. */
export function DeferredAnalytics() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const cancel = whenIdle(() => {
      if (!cancelled) setReady(true);
    });
    return () => {
      cancelled = true;
      cancel();
    };
  }, []);

  return ready ? <Analytics /> : null;
}
