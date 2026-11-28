import type { CanonicalHeroClass } from "../../shared/domain/hero-classes";
import type { HeroPortraitGender } from "./heroSpriteSheets";
import { getCdi136NovicePortraitUrl } from "./noviceCdi136Portraits";
import { getCdi137WarriorPortraitUrl } from "./warriorCdi137Portraits";
import { getCdi138RoguePortraitUrl } from "./rogueCdi138Portraits";
import { getCdi139ArcherPortraitUrl } from "./archerCdi139Portraits";
import { getCdi140MagePortraitUrl } from "./mageCdi140Portraits";
import { getCdi141AcolytePortraitUrl } from "./acolyteCdi141Portraits";
import { getCdi142AedePortraitUrl } from "./aedeCdi142Portraits";
import { getCdi143DruidPortraitUrl } from "./druidCdi143Portraits";
import { getCdi144ArtificerPortraitUrl } from "./artificerCdi144Portraits";
import { getCdi145PugilistPortraitUrl } from "./pugilistCdi145Portraits";

type HeroPortraitResolver = (gender: HeroPortraitGender, variant: number) => string;

// Every canonical class has validated individual sprites; the Record type keeps this exhaustive.
const heroPortraitResolvers: Record<CanonicalHeroClass, HeroPortraitResolver> = {
  Novice: getCdi136NovicePortraitUrl,
  Guerrier: getCdi137WarriorPortraitUrl,
  Voleur: getCdi138RoguePortraitUrl,
  Archer: getCdi139ArcherPortraitUrl,
  Mage: getCdi140MagePortraitUrl,
  Acolyte: getCdi141AcolytePortraitUrl,
  "A\u00e8de": getCdi142AedePortraitUrl,
  Druide: getCdi143DruidPortraitUrl,
  Artificier: getCdi144ArtificerPortraitUrl,
  Pugiliste: getCdi145PugilistPortraitUrl,
};

export interface HeroPortraitAssetRequest {
  classType: CanonicalHeroClass;
  gender: HeroPortraitGender;
  variant: number;
}

export interface ResolvedHeroPortraitAsset {
  url: string;
}

export async function loadHeroPortraitAsset(request: HeroPortraitAssetRequest): Promise<ResolvedHeroPortraitAsset> {
  return {
    url: heroPortraitResolvers[request.classType](request.gender, request.variant),
  };
}
