import { renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const visualState = vi.hoisted(() => ({ scale: 1.4, loaded: new Set<string>() }));

vi.mock("../../src/assets/encounterVisuals", () => {
  const descriptor = (key: string) => ({
    key,
    kind: "enemy",
    version: 1,
    provenance: "test",
    anchor: { x: 0.5, y: 0.93 },
    scale: visualState.scale,
    fallbackGlyph: "L",
    fallback: false,
  });

  return {
    resolveEncounterVisualDescriptor: descriptor,
    peekEncounterVisualAsset: (key: string) => visualState.loaded.has(key)
      ? { descriptor: descriptor(key), url: "/sworn-blade.png", status: "ready" } : null,
    loadEncounterVisualAsset: async (key: string) => ({
      descriptor: descriptor(key),
      url: "/sworn-blade.png",
      status: "ready",
    }),
  };
});

import { useEncounterVisualAsset } from "../../src/hooks/useEncounterVisualAsset";

describe("useEncounterVisualAsset", () => {
  it("refreshes presentation metadata when the visual key stays unchanged", async () => {
    const { result, rerender } = renderHook(() => useEncounterVisualAsset("undercity:smuggler-captain:a"));

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.descriptor.scale).toBe(1.4);

    visualState.scale = 1.36;
    rerender();

    expect(result.current.descriptor.scale).toBe(1.36);
    expect(result.current.url).toBe("/sworn-blade.png");
  });

  it("shows an image already loaded from the very first render, also when the key changes", () => {
    visualState.loaded.add("undercity:rat-pack:a").add("undercity:rat-pack:b");
    const seen: Array<string | null> = [];
    const { rerender } = renderHook(({ key }) => {
      const visual = useEncounterVisualAsset(key);
      seen.push(visual.loading ? null : visual.url);
    }, { initialProps: { key: "undercity:rat-pack:a" } });
    rerender({ key: "undercity:rat-pack:b" });
    expect(new Set(seen)).toEqual(new Set(["/sworn-blade.png"]));
  });
});
