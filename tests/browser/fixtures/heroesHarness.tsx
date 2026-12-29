import { useState } from "react";
import { createRoot } from "react-dom/client";
import AppShell from "../../../src/components/app-shell/AppShell";
import DungeonProgressBanner from "../../../src/components/app-shell/DungeonProgressBanner";
import PrimaryNavigation from "../../../src/components/app-shell/PrimaryNavigation";
import ResourceHeader from "../../../src/components/app-shell/ResourceHeader";
import HeroesPage from "../../../src/components/heroes/HeroesPage";
import { createDungeonProgressBannerView } from "../../../src/domain/dungeonProgressBannerPresentation";
import { equipItem } from "../../../shared/domain/game-calculations";
import { getItemById } from "../../../shared/domain/items/items";
import type { Hero, StoredItemInstance } from "../../../shared/contracts/game";
import { makeHero, makeStoredItem } from "../../fixtures/game";
import "../../../src/index.css";

const readOnly = new URLSearchParams(window.location.search).get("readonly") === "1";
/** A full guild: four heroes in the team, six in reserve, one of them wounded. */
const startHeroes = ([
  ["Ariane", "Guerrier", "Female", ["basic_sword", "wooden_shield"]], ["Borin", "Pugiliste", "Male", ["twin_steel_swords"]],
  ["Maëlle", "Mage", "Female", ["basic_staff"]], ["Lior", "Aède", "Male", ["basic_lute"]],
  ["Célia", "Archer", "Female", ["basic_shortbow"]], ["Doran", "Guerrier", "Male", ["basic_greatsword"]],
  ["Ithil", "Artificier", "Female", ["basic_gear_cannon"]], ["Malakor", "Mage", "Male", ["basic_staff"]],
  ["Nérine", "Acolyte", "Female", ["basic_mace"]], ["Alistair", "Aède", "Male", ["basic_lute"]],
] as const).map(([name, classType, gender, weapons], index) => {
  const worn = [...weapons, "supple_shadow_vest", "silver_ring"].map((itemId, position): StoredItemInstance => {
    const base = getItemById(itemId)!;
    return makeStoredItem({ instanceId: `${name}-${position}`, itemId, itemLevel: base.levelRange.min, rarity: base.minimumRarity });
  });
  const hero = worn.reduce((current, item) => equipItem(current, [item], item.instanceId) as Hero, makeHero({
    id: name, name, classType, gender, level: 24, spriteIndex: index, xp: 900, xpNeeded: 2400, isActive: index < 4, status: index < 4 ? "idle" : "resting",
    activeSkills: ["heavy_blow"], passiveSkills: ["survival_instinct"],
  }));
  return { ...hero, currentHp: index === 4 ? 0 : hero.calculatedStats.maxHp, currentMana: hero.calculatedStats.maxMana };
});

function Harness() {
  const [heroes, setHeroes] = useState(startHeroes);
  const [mutations, setMutations] = useState<string[]>([]);
  const record = (name: string) => setMutations((all) => [...all, name]);
  return <AppShell
    header={<ResourceHeader cityName="Valbois" authenticated resources={{ gold: 1240, food: 380, wood: 210, stone: 160, ore: 95 }} rates={{ food: 1, wood: 1, stone: 1, ore: 1 }} accountActive={false} onOpenAccount={() => {}} />}
    statusLayer={<output data-testid="mutations" className="sr-only">{mutations.join(" ")}</output>}
    navigation={<PrimaryNavigation activeTab="heroes" authenticated onChange={() => {}} />}
    progress={<DungeonProgressBanner view={createDungeonProgressBannerView({ heroes: heroes.filter((hero) => hero.isActive), floor: 3, room: 2, autoExplore: false, encounter: null, isExploring: false, canMutate: true })} onAction={() => {}} />}
  >
    <HeroesPage
      heroes={heroes}
      resources={{ gold: 5_000, food: 100, wood: 100, stone: 100, ore: 100 }}
      buildings={{ guilde: 8 }}
      canMutate={!readOnly}
      onDismissHero={(id) => { record(`dismiss:${id}`); setHeroes((all) => all.filter((hero) => hero.id !== id)); }}
      onToggleHeroActive={(id) => { record(`toggle:${id}`); setHeroes((all) => all.map((hero) => hero.id === id ? { ...hero, isActive: !hero.isActive } : hero)); }}
      onRecruitHero={() => record("recruit")}
      onUnequipItem={(id, slot) => { record(`unequip:${id}:${slot}`); setHeroes((all) => all.map((hero) => hero.id === id ? { ...hero, equipment: { ...hero.equipment, [slot]: null } } : hero)); }}
      onGoToTab={(tab) => record(`tab:${tab}`)}
    />
  </AppShell>;
}

createRoot(document.getElementById("root")!).render(<Harness />);
