import { useLayoutEffect, useState, type RefObject } from "react";

interface Box { left: number; top: number; width: number; height: number }
interface Point { x: number; y: number }
/**
 * `sprite` is the whole drawn image around the visible part. `tips` are the
 * highest visible points of its left and right edges: a raised staff or hand.
 * `centre` is the middle of the body, not of a weapon held at arm's length.
 */
export interface BodyBox extends Box { sprite: Box; centre?: number; tips?: { left: Point; right: Point } }

const size = 64;
interface Outline { minX: number; minY: number; maxX: number; maxY: number; centre: number; left: Point; right: Point }
/** Reading pixels is slow and a picture never changes: each one is read once (CDI-116). */
const outlines = new Map<string, Outline | null>();

/** Visible pixels of a loaded picture, on a grid of 64 by 64. */
export function readOutline(image: HTMLImageElement): Outline | null {
  if (!image.naturalHeight || typeof CanvasRenderingContext2D === "undefined") return null;
  const known = outlines.get(image.currentSrc);
  if (known !== undefined) return known;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return null;
  context.drawImage(image, 0, 0, size, size);
  const pixels = context.getImageData(0, 0, size, size).data;
  let [minX, minY, maxX, maxY] = [size, size, -1, -1];
  for (let index = 0; index < size * size; index += 1) {
    if (pixels[index * 4 + 3] < 60) continue;
    minX = Math.min(minX, index % size);
    maxX = Math.max(maxX, (index % size) + 1);
    minY = Math.min(minY, Math.floor(index / size));
    maxY = Math.max(maxY, Math.floor(index / size) + 1);
  }
  const tip = (from: number, to: number) => {
    for (let index = minY * size; index < maxY * size; index += 1) {
      const column = index % size;
      if (column >= from && column < to && pixels[index * 4 + 3] >= 60) return { x: column + 0.5, y: Math.floor(index / size) + 0.5 };
    }
    return { x: (from + to) / 2, y: (minY + maxY) / 2 };
  };
  const edge = Math.max(2, Math.round((maxX - minX) * 0.16));
  // A long weapon can leave the middle of the picture empty: the hit then goes to the nearest part of the body.
  const row = Math.min(size - 1, Math.floor(minY + (maxY - minY) * 0.45)) * size;
  const painted = (column: number) => pixels[(row + column) * 4 + 3] >= 60;
  let centre = (minX + maxX) / 2;
  const middle = Math.floor(centre);
  if (maxX > 0 && !painted(middle) && !painted(middle - 1) && !painted(middle + 1)) {
    let nearest = Infinity;
    for (let from = minX; from < maxX; from += 1) {
      let to = from;
      while (to < maxX && painted(to)) to += 1;
      const gap = to <= middle ? middle - to : from - middle;
      if (to - from >= 4 && gap < nearest) [nearest, centre] = [gap, (from + to) / 2];
      from = to;
    }
  }
  const outline = maxX < 0 ? null : { minX, minY, maxX, maxY, centre, left: tip(minX, minX + edge), right: tip(maxX - edge, maxX) };
  if (image.currentSrc) outlines.set(image.currentSrc, outline);
  return outline;
}

/** Visible part of the sprite, in % of the actor box: small creatures fill only part of it. */
export function measureVisibleBody(image: HTMLImageElement | null | undefined): BodyBox | null {
  const shell = image?.parentElement;
  if (!image?.naturalHeight || !shell?.offsetHeight) return null;
  const outline = readOutline(image);
  if (!outline) return null;
  const { minX, minY, maxX, maxY } = outline;
  // The sprite is drawn bottom-centred in its box, "contain" or height-fitted.
  const ratio = image.naturalWidth / image.naturalHeight;
  const drawnHeight = Math.min(image.offsetHeight, image.offsetWidth / ratio);
  const drawnWidth = drawnHeight * ratio;
  const shift = new DOMMatrix(getComputedStyle(image).transform);
  const x = image.offsetLeft + shift.e + (image.offsetWidth - drawnWidth) / 2;
  const y = image.offsetTop + shift.f + image.offsetHeight - drawnHeight;
  const place = (point: Point) => ({
    x: ((x + (point.x / size) * drawnWidth) / shell.offsetWidth) * 100,
    y: ((y + (point.y / size) * drawnHeight) / shell.offsetHeight) * 100,
  });
  return {
    centre: place({ x: outline.centre, y: 0 }).x,
    tips: { left: place(outline.left), right: place(outline.right) },
    left: ((x + (minX / size) * drawnWidth) / shell.offsetWidth) * 100,
    top: ((y + (minY / size) * drawnHeight) / shell.offsetHeight) * 100,
    width: (((maxX - minX) / size) * drawnWidth / shell.offsetWidth) * 100,
    height: (((maxY - minY) / size) * drawnHeight / shell.offsetHeight) * 100,
    sprite: {
      left: (x / shell.offsetWidth) * 100, top: (y / shell.offsetHeight) * 100,
      width: (drawnWidth / shell.offsetWidth) * 100, height: (drawnHeight / shell.offsetHeight) * 100,
    },
  };
}

/** Body box of the sprite next to the anchor, measured again once the sprite is loaded. */
export function useVisibleBody(anchor: RefObject<SVGSVGElement | null>, spriteLoaded: boolean): BodyBox {
  const [body, setBody] = useState<BodyBox>({
    left: 12, top: 4, width: 76, height: 94, sprite: { left: 0, top: 0, width: 100, height: 100 },
  });
  useLayoutEffect(() => {
    const measured = measureVisibleBody(anchor.current?.parentElement?.querySelector("img"));
    if (measured) setBody(measured);
  }, [anchor, spriteLoaded]);
  return body;
}

/**
 * Puts a hit on the visible body of its target (CDI-162), as `--body-x` and
 * `--body-y`; `share` is the height on that body, from its top. Offsets ignore
 * the movements being played, so a recoiling target keeps the same point.
 */
export function useStrikePoint(anchor: RefObject<HTMLElement | SVGElement | null>, share: number): void {
  useLayoutEffect(() => {
    const mark = anchor.current;
    const actor = mark?.closest<HTMLElement>("[data-actor-id]");
    if (!mark || !actor) return;
    let request = 0;
    const place = () => {
      const image = actor.querySelector("img");
      const body = image?.complete ? measureVisibleBody(image) : null;
      const shell = image?.parentElement;
      if (!body || !shell) {
        if (image) request = requestAnimationFrame(place);
        return;
      }
      let [x, y] = [0, 0];
      for (let box: HTMLElement | null = shell; box && box !== actor; box = box.offsetParent as HTMLElement | null) {
        x += box.offsetLeft;
        y += box.offsetTop;
      }
      mark.style.setProperty("--body-x", `${(x + ((body.centre ?? body.left + body.width / 2) / 100) * shell.offsetWidth).toFixed(1)}px`);
      mark.style.setProperty("--body-y", `${(y + ((body.top + body.height * share) / 100) * shell.offsetHeight).toFixed(1)}px`);
    };
    place();
    return () => cancelAnimationFrame(request);
  }, [anchor, share]);
}

/** Actor box ratio used by the drawings around a body (width 100 units, height 130). */
export const BODY_UNITS = { width: 100, height: 130 } as const;
