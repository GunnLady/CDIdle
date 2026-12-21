/** Parts cut out of the validated image of a room device, so that they can move without a new drawing. */
export type Point = readonly [number, number];

/** The drawings, 768 × 512, sit at the bottom of a box of ratio 1.08. */
export const PROP_IMAGE = { width: 768, height: 512, top: 1 - 1.08 / 1.5 };
const percent = ([x, y]: Point) =>
  `${((x / PROP_IMAGE.width) * 100).toFixed(2)}% ${((PROP_IMAGE.top + (y / PROP_IMAGE.height) * (1 - PROP_IMAGE.top)) * 100).toFixed(2)}%`;
const outline = (points: readonly Point[]) => points.map(percent).join(",");

/** Clip that keeps one part, its points given in pixels of the image. */
export const cutOut = (part: readonly Point[]) => `polygon(${outline(part)})`;

/** Clip that keeps everything but the parts. */
export const withHoles = (...parts: readonly (readonly Point[])[]) =>
  `polygon(evenodd,0 0,100% 0,100% 100%,0 100%,0 0,${parts.map((part) => `${outline([...part, part[0]])},0 0`).join(",")})`;
