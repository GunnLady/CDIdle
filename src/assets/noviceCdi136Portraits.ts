import { NOVICE_PORTRAIT_VARIANT_COUNT } from "../../shared/domain/hero-portrait-identity";
import { createNormalizedHeroPortraitResolver } from "./normalizedHeroPortraits";

export { NOVICE_PORTRAIT_VARIANT_COUNT as CDI136_NOVICE_VARIANT_COUNT };

const portraitUrls = import.meta.glob<string>(
  "../../assets/design/hero-sprites/cdi-136/runtime-webp-v1/{male,female}/*.webp",
  { eager: true, import: "default" },
);

export const getCdi136NovicePortraitUrl = createNormalizedHeroPortraitResolver(
  portraitUrls,
  /novice-(male|female)-(\d{2})-v1\.webp$/,
  NOVICE_PORTRAIT_VARIANT_COUNT,
  "CDI-136 Novice",
);
