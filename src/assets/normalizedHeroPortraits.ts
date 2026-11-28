import type { HeroPortraitGender } from "./heroSpriteSheets";

// Wrap any persisted variant (including negative values) into 0..variantCount-1.
export function normalizeHeroVariant(variant: number, variantCount: number): number {
  return ((variant % variantCount) + variantCount) % variantCount;
}

// Index into a [female 1..n, male 1..n] list of sprite URLs.
export function genderedVariantIndex(gender: HeroPortraitGender, variant: number, variantCount: number): number {
  return (gender === "Female" ? 0 : variantCount) + normalizeHeroVariant(variant, variantCount);
}

export function createNormalizedHeroPortraitResolver(
  portraitUrls: Record<string, string>,
  filenamePattern: RegExp,
  variantCount: number,
  provenance: string,
): (gender: HeroPortraitGender, variant: number) => string {
  const portraitsByKey = new Map<string, string>();
  for (const [path, url] of Object.entries(portraitUrls)) {
    const match = filenamePattern.exec(path);
    if (match) portraitsByKey.set(`${match[1]}:${match[2]}`, url);
  }

  return (gender, variant) => {
    const normalizedVariant = normalizeHeroVariant(variant, variantCount);
    const key = `${gender.toLowerCase()}:${String(normalizedVariant + 1).padStart(2, "0")}`;
    const url = portraitsByKey.get(key);
    if (!url) throw new Error(`Missing ${provenance} portrait: ${key}`);
    return url;
  };
}
