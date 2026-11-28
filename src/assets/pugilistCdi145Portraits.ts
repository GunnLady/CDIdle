import female1 from "../../assets/design/hero-sprites/cdi-145/runtime-webp-v1/female/pugilist-female-01-v1.webp";
import female2 from "../../assets/design/hero-sprites/cdi-145/runtime-webp-v1/female/pugilist-female-02-v1.webp";
import female3 from "../../assets/design/hero-sprites/cdi-145/runtime-webp-v1/female/pugilist-female-03-v1.webp";
import female4 from "../../assets/design/hero-sprites/cdi-145/runtime-webp-v1/female/pugilist-female-04-v1.webp";
import female5 from "../../assets/design/hero-sprites/cdi-145/runtime-webp-v1/female/pugilist-female-05-v1.webp";
import female6 from "../../assets/design/hero-sprites/cdi-145/runtime-webp-v1/female/pugilist-female-06-v1.webp";
import female7 from "../../assets/design/hero-sprites/cdi-145/runtime-webp-v1/female/pugilist-female-07-v1.webp";
import female8 from "../../assets/design/hero-sprites/cdi-145/runtime-webp-v1/female/pugilist-female-08-v1.webp";
import female9 from "../../assets/design/hero-sprites/cdi-145/runtime-webp-v1/female/pugilist-female-09-v1.webp";
import female10 from "../../assets/design/hero-sprites/cdi-145/runtime-webp-v1/female/pugilist-female-10-v1.webp";
import male1 from "../../assets/design/hero-sprites/cdi-145/runtime-webp-v1/male/pugilist-male-01-v1.webp";
import male2 from "../../assets/design/hero-sprites/cdi-145/runtime-webp-v1/male/pugilist-male-02-v1.webp";
import male3 from "../../assets/design/hero-sprites/cdi-145/runtime-webp-v1/male/pugilist-male-03-v1.webp";
import male4 from "../../assets/design/hero-sprites/cdi-145/runtime-webp-v1/male/pugilist-male-04-v1.webp";
import male5 from "../../assets/design/hero-sprites/cdi-145/runtime-webp-v1/male/pugilist-male-05-v1.webp";
import male6 from "../../assets/design/hero-sprites/cdi-145/runtime-webp-v1/male/pugilist-male-06-v1.webp";
import male7 from "../../assets/design/hero-sprites/cdi-145/runtime-webp-v1/male/pugilist-male-07-v1.webp";
import male8 from "../../assets/design/hero-sprites/cdi-145/runtime-webp-v1/male/pugilist-male-08-v1.webp";
import male9 from "../../assets/design/hero-sprites/cdi-145/runtime-webp-v1/male/pugilist-male-09-v1.webp";
import male10 from "../../assets/design/hero-sprites/cdi-145/runtime-webp-v1/male/pugilist-male-10-v1.webp";
import type { HeroPortraitGender } from "./heroSpriteSheets";
import { genderedVariantIndex } from "./normalizedHeroPortraits";
export const CDI145_PUGILIST_VARIANT_COUNT = 10;
const portraitUrls = [female1, female2, female3, female4, female5, female6, female7, female8, female9, female10, male1, male2, male3, male4, male5, male6, male7, male8, male9, male10];
export function getCdi145PugilistPortraitUrl(gender: HeroPortraitGender, variant: number): string {
  return portraitUrls[genderedVariantIndex(gender, variant, CDI145_PUGILIST_VARIANT_COUNT)];
}
