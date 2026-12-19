import { useEffect, useState } from "react";
import {
  loadEncounterVisualAsset,
  peekEncounterVisualAsset,
  resolveEncounterVisualDescriptor,
  type LoadedEncounterVisual,
} from "../assets/encounterVisuals";

export function useEncounterVisualAsset(key: string): LoadedEncounterVisual & { loading: boolean } {
  const descriptor = resolveEncounterVisualDescriptor(key);
  // An image already loaded is shown at once: every action mounts its actors again.
  const [resolved, setResolved] = useState<LoadedEncounterVisual>(() => peekEncounterVisualAsset(key) ?? {
    descriptor,
    url: null,
    status: "fallback",
  });
  const [loading, setLoading] = useState(resolved.url === null);

  useEffect(() => {
    let active = true;
    const ready = peekEncounterVisualAsset(key);
    setLoading(!ready);
    setResolved(ready ?? { descriptor: resolveEncounterVisualDescriptor(key), url: null, status: "fallback" });
    void loadEncounterVisualAsset(key).then((asset) => {
      if (!active) return;
      setResolved(asset);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [key]);

  if (resolved.descriptor.key !== key) {
    const ready = peekEncounterVisualAsset(key);
    if (ready) return { ...ready, loading: false };
    return {
      descriptor,
      url: null,
      status: "fallback",
      loading: true,
    };
  }
  return { ...resolved, descriptor, loading };
}
