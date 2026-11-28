import { useEffect } from "react";

// Subscribe to the browser online/offline events for the lifetime of the handlers.
export function useBrowserConnectivityEvents(handlers: { onOffline: () => void; onOnline: () => void }) {
  const { onOffline, onOnline } = handlers;
  useEffect(() => {
    window.addEventListener("offline", onOffline);
    window.addEventListener("online", onOnline);
    return () => {
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", onOnline);
    };
  }, [onOffline, onOnline]);
}
