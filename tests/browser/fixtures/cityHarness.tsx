import { useState } from "react";
import { createRoot } from "react-dom/client";
import CityDashboard from "../../../src/components/city/CityDashboard";
import AppShell from "../../../src/components/app-shell/AppShell";
import DungeonProgressBanner from "../../../src/components/app-shell/DungeonProgressBanner";
import PrimaryNavigation from "../../../src/components/app-shell/PrimaryNavigation";
import ResourceHeader from "../../../src/components/app-shell/ResourceHeader";
import { createDungeonProgressBannerView } from "../../../src/domain/dungeonProgressBannerPresentation";
import { createForgeWorkspaceView } from "../../../src/domain/forgePresentation";
import type { Rarity } from "../../../shared/contracts/game";
import { makeHero } from "../../fixtures/game";
import "../../../src/index.css";

const params = new URLSearchParams(window.location.search);
const readOnly = params.get("readonly") === "1";
const forgeLevel = Number(params.get("forge") ?? 1);
/** The whole game frame, two plans in three known and every material owned. */
const workshop = params.get("workshop") === "1";
const plans = createForgeWorkspaceView({ materials: [], blueprints: [], selectedRecipeId: "", heroes: [], gold: 0 }).recipes.filter((_, index) => index % 3 !== 2);
const party = ([["Ariane", 13], ["Borin", 13], ["Céleste", 12], ["Maëlle", 12], ["Abel", 9]] as const)
  .map(([name, level], index) => makeHero({ id: `hero-${index}`, name, level, isActive: index < 4 }));
type Pending = { previewId: string; itemId: string; itemLevel?: number; offeredRarity: Rarity };

function Harness() {
  const [mutationCount, setMutationCount] = useState(0);
  const [pending, setPending] = useState<Pending | null>(null);
  const recordMutation = () => setMutationCount((count) => count + 1);

  const page = <>
    <output data-testid="mutation-count" className="sr-only">{mutationCount}</output>
    <CityDashboard
      resources={{ gold: 100_000, food: 100_000, wood: 100_000, stone: 100_000, ore: 100_000 }}
      buildings={{
        habitation: 1, ferme: 1, scierie: 1, carriere: 1, mine: 1, maison_chef: 1, guilde: 1,
        caserne: 1, temple: 1, academie: 1, cercle: 1, lair: 1, poste_chasse: 1, forge: forgeLevel,
      }}
      citizens={{ farmers: 0, woodcutters: 0, quarrymen: 0, miners: 0, unassigned: 3 }}
      totalCitizensCount={3}
      citizenGrowthProgress={50}
      highestFloorReached={6}
      canMutate={!readOnly}
      heroes={party}
      pendingForge={pending}
      forgeMaterials={workshop ? [
        { materialId: "metal_scrap", rarity: "common", count: 120 }, { materialId: "refined_metal", rarity: "uncommon", count: 60 },
        { materialId: "enchanted_fragment", rarity: "rare", count: 3 }, { materialId: "arcane_core", rarity: "epic", count: 2 },
        { materialId: "legendary_essence", rarity: "legendary", count: 1 }, { materialId: "rat_king_mark", rarity: "epic", count: 2 },
      ] : [
        { materialId: "metal_scrap", rarity: "common", count: 24 },
        { materialId: "refined_metal", rarity: "uncommon", count: 2 },
      ]}
      itemBlueprints={workshop ? plans.map((plan) => ({ itemId: plan.id, unlocked: true })) : [{ itemId: "starter_sword", unlocked: true }]}
      battleLogs={[
        { id: "colony", timestamp: "10:00", message: "La scierie produit du bois.", type: "info", category: "colony" },
        { id: "dungeon", timestamp: "10:01", message: "Le groupe terrasse un squelette.", type: "victory", category: "dungeon" },
      ]}
      onClearCityLogs={recordMutation}
      onUpgradeBuilding={recordMutation}
      onAllocateCitizen={recordMutation}
      onStartForge={(itemId, heroId) => { recordMutation(); setPending({ previewId: `preview-${itemId}`, itemId, itemLevel: party.find((hero) => hero.id === heroId)?.level ?? 1, offeredRarity: "rare" }); }}
      onFinalizeForge={() => { recordMutation(); setPending(null); }}
      onCancelForge={() => { recordMutation(); setPending(null); }}
    />
  </>;
  if (!workshop) return <main className="mx-auto w-full max-w-[1440px] p-3 sm:p-6">{page}</main>;
  return <AppShell
    header={<ResourceHeader cityName="Valbois" authenticated resources={{ gold: 1240, food: 380, wood: 210, stone: 160, ore: 95 }} rates={{ food: 1, wood: 1, stone: 1, ore: 1 }} accountActive={false} onOpenAccount={() => {}} />}
    statusLayer={null}
    navigation={<PrimaryNavigation activeTab="city" authenticated onChange={() => {}} />}
    progress={<DungeonProgressBanner view={createDungeonProgressBannerView({ heroes: [], floor: 3, room: 2, autoExplore: false, encounter: null, isExploring: false, canMutate: true })} onAction={() => {}} />}
  >{page}</AppShell>;
}

createRoot(document.getElementById("root")!).render(<Harness />);
