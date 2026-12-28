import { useLayoutEffect, useState, type RefObject } from "react";

/** Height left on screen below the top of the element, on wide screens where the page itself does not scroll. */
export function useFillHeight(anchor: RefObject<HTMLElement | null>, minimum: number): number | undefined {
  const [height, setHeight] = useState<number>();
  useLayoutEffect(() => {
    const element = anchor.current;
    if (!element || typeof ResizeObserver === "undefined") return;
    const wide = globalThis.matchMedia("(min-width: 80rem)");
    const measure = () => {
      const page = element.closest("main");
      const top = element.getBoundingClientRect().top + (page?.scrollTop ?? 0);
      const bottomSpace = page?.firstElementChild ? parseFloat(getComputedStyle(page.firstElementChild).paddingBottom) : 0;
      setHeight(wide.matches ? Math.max(minimum, Math.floor(globalThis.innerHeight - top - bottomSpace)) : undefined);
    };
    measure();
    // The navigation above can change height without the window changing.
    const observer = new ResizeObserver(measure);
    const above = document.querySelector("[data-testid='persistent-page-navigation']");
    for (const target of [document.documentElement, above]) if (target) observer.observe(target);
    globalThis.addEventListener("resize", measure);
    return () => { observer.disconnect(); globalThis.removeEventListener("resize", measure); };
  }, [anchor, minimum]);
  return height;
}
