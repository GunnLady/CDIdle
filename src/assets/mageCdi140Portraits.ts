import { createNormalizedHeroPortraitResolver } from "./normalizedHeroPortraits";

export const CDI140_MAGE_VARIANT_COUNT = 10;

const portraitUrls = import.meta.glob<string>(
  "../../assets/design/hero-sprites/cdi-140/runtime-webp-v1/{male,female}/*.webp",
  { eager: true, import: "default" },
);

export const getCdi140MagePortraitUrl = createNormalizedHeroPortraitResolver(
  portraitUrls,
  /mage-(male|female)-(\d{2})-v1\.webp$/,
  CDI140_MAGE_VARIANT_COUNT,
  "CDI-140 Mage",
);
