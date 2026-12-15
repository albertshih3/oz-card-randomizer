/**
 * Schedules work for after first paint: requestIdleCallback when available,
 * otherwise a short timeout. Returns a cancel function.
 */
export function whenIdle(callback: () => void, timeoutMs = 2000): () => void {
  if (typeof window === "undefined") return () => {};
  if (typeof window.requestIdleCallback === "function") {
    const id = window.requestIdleCallback(callback, { timeout: timeoutMs });
    return () => window.cancelIdleCallback?.(id);
  }
  const timer = window.setTimeout(callback, 1);
  return () => window.clearTimeout(timer);
}
