import { useState } from "react";
import { createRoot } from "react-dom/client";
import AppShell from "../../../src/components/app-shell/AppShell";
import DungeonProgressBanner from "../../../src/components/app-shell/DungeonProgressBanner";
import PrimaryNavigation from "../../../src/components/app-shell/PrimaryNavigation";
import ResourceHeader from "../../../src/components/app-shell/ResourceHeader";
import StoragePage from "../../../src/components/storage/StoragePage";
import { createDungeonProgressBannerView } from "../../../src/domain/dungeonProgressBannerPresentation";
import { ITEM_LIBRARY } from "../../../shared/domain/items/items";
import { equipItem } from "../../../shared/domain/game-calculations";
import type { Hero, StoredItemInstance } from "../../../shared/contracts/game";
import { makeHero } from "../../fixtures/game";
import "../../../src/index.css";

const readOnly = new URLSearchParams(window.location.search).get("readonly") === "1";
const legacy = ITEM_LIBRARY.filter((item) => item.powerModelId === "legacy-fixed-v1" && (item.requiredLevel ?? 1) <= 20);
/** A chest as full as a real one: about sixty items, one of them owned four times. */
const startItems = Array.from({ length: 60 }, (_, position): StoredItemInstance => {
  const index = position < 57 ? position : 4;
  const item = legacy[(index * 7) % legacy.length];
  return { instanceId: `item-${position}`, itemId: item.id, itemLevel: item.requiredLevel ?? 1, powerModelId: "legacy-fixed-v1", rarity: index % 9 === 4 ? "rare" : index % 5 === 2 ? "uncommon" : "common" };
});
const startHeroes = ([["Ariane", "Guerrier", "Female", "basic_sword"], ["Borin", "Pugiliste", "Male", "basic_bo"], ["Maëlle", "Mage", "Female", "basic_staff"], ["Lior", "Aède", "Male", "basic_lute"]] as const)
  .map(([name, classType, gender, itemId], index) => {
    const worn: StoredItemInstance = { instanceId: `worn-${index}`, itemId, itemLevel: 10, powerModelId: "legacy-fixed-v1", rarity: "common" };
    return equipItem(makeHero({ id: name, name, classType, gender, level: 14, spriteIndex: index }), [worn], worn.instanceId) as Hero;
  });

function Harness() {
  const [items, setItems] = useState(startItems);
  const [mutations, setMutations] = useState<string[]>([]);
  const record = (name: string) => setMutations((all) => [...all, name]);
  return <AppShell
    header={<ResourceHeader cityName="Valbois" authenticated resources={{ gold: 1240, food: 380, wood: 210, stone: 160, ore: 95 }} rates={{ food: 1, wood: 1, stone: 1, ore: 1 }} accountActive={false} onOpenAccount={() => {}} />}
    statusLayer={<output data-testid="mutations" className="sr-only">{mutations.join(" ")}</output>}
    navigation={<PrimaryNavigation activeTab="storage" authenticated onChange={() => {}} />}
    progress={<DungeonProgressBanner view={createDungeonProgressBannerView({ heroes: startHeroes, floor: 3, room: 2, autoExplore: false, encounter: null, isExploring: false, canMutate: true })} onAction={() => {}} />}
  >
    <StoragePage
      storedItems={items}
      heroes={startHeroes}
      isForgeUnlocked
      forgeMaterials={[{ materialId: "metal_scrap", rarity: "common", count: 414 }, { materialId: "refined_metal", rarity: "uncommon", count: 124 }]}
      canMutate={!readOnly}
      onEquipItem={() => record("equip")}
      onRecycleItems={(ids) => { record(`recycle:${ids.length}`); setItems((all) => all.filter((item) => !ids.includes(item.instanceId))); }}
      onLockItems={(ids, locked) => { record(locked ? "lock" : "unlock"); setItems((all) => all.map((item) => ids.includes(item.instanceId) ? { ...item, locked } : item)); }}
    />
  </AppShell>;
}

createRoot(document.getElementById("root")!).render(<Harness />);
