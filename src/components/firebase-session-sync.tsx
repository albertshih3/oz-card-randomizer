import { useEffect } from "react";
import { useAuth } from "@clerk/react";
import { syncFirebaseIdentity } from "@/lib/firebase-auth";
import { reportError } from "@/lib/errors";

/** Signs Firebase out whenever Clerk signs out or switches user. */
export function FirebaseSessionSync() {
  const { isLoaded, userId } = useAuth();

  useEffect(() => {
    if (!isLoaded) return;
    syncFirebaseIdentity(userId ?? null).catch((err) => {
      reportError(err, "sync Firebase session");
    });
  }, [isLoaded, userId]);

  return null;
}
