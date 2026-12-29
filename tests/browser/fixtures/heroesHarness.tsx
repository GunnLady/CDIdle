import { useState } from "react";
import { createRoot } from "react-dom/client";
import AppShell from "../../../src/components/app-shell/AppShell";
import DungeonProgressBanner from "../../../src/components/app-shell/DungeonProgressBanner";
import PrimaryNavigation from "../../../src/components/app-shell/PrimaryNavigation";
import ResourceHeader from "../../../src/components/app-shell/ResourceHeader";
import HeroesPage from "../../../src/components/heroes/HeroesPage";
import { createDungeonProgressBannerView } from "../../../src/domain/dungeonProgressBannerPresentation";
import { guildHeroes } from "./guildHeroes";
import "../../../src/index.css";

const readOnly = new URLSearchParams(window.location.search).get("readonly") === "1";

function Harness() {
  const [heroes, setHeroes] = useState(guildHeroes);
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
