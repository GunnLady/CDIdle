import { useEffect, useState } from "react";
import { loadHeroPortraitAsset } from "../assets/heroPortraitAssets";
import { resolveHeroPortraitIdentity, type HeroPortraitView } from "../domain/heroPortrait";

/** Middle of the head and its top, as shares of the full-body picture. */
interface HeadPosition { x: number; top: number }
const usualHead: HeadPosition = { x: 0.5, top: 0.1 };
/** Share of the picture's height shown: head and shoulders. */
const FACE_SHARE = 0.245;
/** A picture never changes: each one is read once. */
const heads = new Map<string, HeadPosition>();

function findHead(image: HTMLImageElement): HeadPosition {
  const known = heads.get(image.src);
  if (known) return known;
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 128;
  const context = typeof CanvasRenderingContext2D === "undefined" ? null : canvas.getContext("2d", { willReadFrequently: true });
  if (!context || !image.naturalWidth) return usualHead;
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
  const painted = (column: number, row: number) => data[(row * canvas.width + column) * 4 + 3] > 100;
  let top = -1;
  let [sum, count] = [0, 0];
  for (let row = 0; row < canvas.height && (top < 0 || row < top + 14); row += 1) {
    for (let column = 0; column < canvas.width; column += 1) {
      if (!painted(column, row)) continue;
      if (top < 0) top = row;
      sum += column + 0.5;
      count += 1;
    }
  }
  const head = count ? { x: sum / count / canvas.width, top: top / canvas.height } : usualHead;
  heads.set(image.src, head);
  return head;
}

/** Head and shoulders of a hero, where a full body would be too small to recognise. */
export default function HeroFace({ hero, className = "h-11 w-11" }: { hero: HeroPortraitView; className?: string }) {
  const { gender, variant } = resolveHeroPortraitIdentity(hero);
  const [url, setUrl] = useState<string>();
  const [view, setView] = useState({ head: usualHead, ratio: 341 / 692 });
  useEffect(() => {
    let active = true;
    loadHeroPortraitAsset({ classType: hero.classType, gender, variant })
      .then((asset) => { if (active) setUrl(asset.url); })
      .catch((error: unknown) => { console.error("Error loading hero face:", error); });
    return () => { active = false; };
  }, [gender, hero.classType, variant]);
  const height = 100 / FACE_SHARE;
  return <span aria-hidden="true" data-testid="hero-face" className={`relative block shrink-0 overflow-hidden rounded-ui-control border border-ui-accent/50 bg-[#160f0a] ${className}`}>
    {url && <img
      src={url}
      alt=""
      draggable={false}
      className="absolute max-w-none select-none"
      onLoad={(event) => { const image = event.currentTarget; if (image.naturalHeight) setView({ head: findHead(image), ratio: image.naturalWidth / image.naturalHeight }); }}
      style={{ height: `${height}%`, width: `${height * view.ratio}%`, left: `${50 - view.head.x * height * view.ratio}%`, top: `${6 - view.head.top * height}%` }}
    />}
  </span>;
}
