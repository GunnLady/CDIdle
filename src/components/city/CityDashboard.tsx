import { Hammer } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { BattleLogEntry, CitizenAllocation, Hero, ItemBlueprint, Rarity, ResourceRates, Resources, StoredForgeMaterialStack } from "../../../shared/contracts/game";
import { createCityDashboardView, createCityHistoryView } from "../../domain/cityPresentation";
import { createForgeHeroes, createForgeProgressionView } from "../../domain/forgePresentation";
import { getJustForgedMessage } from "../../domain/townEventLog";
import Button from "../../ui/primitives/Button";
import AssignmentPanel from "./AssignmentPanel";
import BuildingListPanel from "./BuildingListPanel";
import ForgeWorkspace from "./ForgeWorkspace";
import SelectedBuildingPanel from "./SelectedBuildingPanel";
import CityHistoryPanel from "./CityHistoryPanel";

interface CityDashboardProps {
  resources: Resources; buildings: Record<string, number>; citizens: CitizenAllocation; totalCitizensCount: number;
  citizenGrowthProgress: number; highestFloorReached: number; canMutate: boolean; rates?: ResourceRates;
  heroes: Hero[]; forgeMaterials: StoredForgeMaterialStack[]; itemBlueprints: ItemBlueprint[];
  battleLogs?: BattleLogEntry[]; onClearCityLogs?: () => void;
  pendingForge?: { previewId: string; itemId: string; itemLevel?: number; offeredRarity: Rarity } | null;
  onUpgradeBuilding: (id: string) => void; onAllocateCitizen: (role: keyof Omit<CitizenAllocation, "unassigned">, amount: number) => void;
  onStartForge: (recipeId: string, heroId?: string) => void; onFinalizeForge: (previewId: string, acceptUpgrade: boolean, chosenModifierStat?: string) => void; onCancelForge: (previewId: string) => void;
}

export default function CityDashboard(props: CityDashboardProps) {
  const view = useMemo(() => createCityDashboardView({ resources: props.resources, buildings: props.buildings, citizens: props.citizens, totalCitizens: props.totalCitizensCount, citizenGrowthProgress: props.citizenGrowthProgress, highestFloorReached: props.highestFloorReached, rates: props.rates }), [props.resources, props.buildings, props.citizens, props.totalCitizensCount, props.citizenGrowthProgress, props.highestFloorReached, props.rates]);
  const history = useMemo(() => createCityHistoryView(props.battleLogs ?? []), [props.battleLogs]);
  const forgeHeroes = useMemo(() => createForgeHeroes(props.heroes), [props.heroes]);
  const [selectedBuildingId, setSelectedBuildingId] = useState("habitation");
  const forgeLevel = props.buildings.forge ?? 0;
  const pendingId = props.pendingForge?.previewId;
  const [section, setSection] = useState<"buildings" | "craft">(pendingId ? "craft" : "buildings");
  // A new item to finish shows itself; leaving the tab afterwards stays possible.
  useEffect(() => { if (pendingId) setSection("craft"); }, [pendingId]);
  const selected = view.buildings.find((building) => building.id === selectedBuildingId) ?? view.buildings[0];
  useEffect(() => { if (selected && selected.id !== selectedBuildingId) setSelectedBuildingId(selected.id); }, [selected, selectedBuildingId]);
  if (!selected) return null;
  const crafting = section === "craft" && forgeLevel > 0;
  const forgeProgression = createForgeProgressionView(forgeLevel);
  const sectionButton = (id: typeof section, label: string) => <button type="button" aria-pressed={crafting === (id === "craft")} onClick={() => setSection(id)} className={`min-h-11 cursor-pointer rounded-ui-control border px-5 text-sm font-bold focus-visible:outline-ui-focus ${crafting === (id === "craft") ? "border-ui-accent bg-[#3a2513] text-ui-text" : "border-ui-border bg-[#160f0a] text-[#d8c4a4] hover:border-ui-accent"}`}>
    {label}{id === "craft" && pendingId && <>{" "}<span className="ml-1 rounded-full bg-ui-accent px-2 py-0.5 text-[13px] text-ui-canvas">1 objet à finir</span></>}
  </button>;
  return <section aria-labelledby="city-page-title" className="space-y-2 animate-fade-in motion-reduce:animate-none">
    <h2 id="city-page-title" className="sr-only">Cité</h2>
    {forgeLevel > 0 && <div role="group" aria-label="Sections de la cité" className="flex flex-wrap gap-1">{sectionButton("buildings", "Bâtiments")}{sectionButton("craft", "Fabrication")}</div>}
    {crafting ? <ForgeWorkspace forgeLevel={forgeLevel} gold={props.resources.gold} heroes={forgeHeroes} canMutate={props.canMutate} materials={props.forgeMaterials} blueprints={props.itemBlueprints} pending={props.pendingForge} justForged={getJustForgedMessage(props.battleLogs ?? [])} onStart={props.onStartForge} onFinalize={props.onFinalizeForge} onCancel={props.onCancelForge} /> : <div className="space-y-6">
    <div className="grid grid-cols-1 items-start gap-4 xl:flex xl:items-stretch">
      <div data-testid="city-primary-column" className="contents xl:flex xl:min-w-0 xl:flex-[2.2_1_0%] xl:flex-col xl:gap-4">
        <SelectedBuildingPanel building={selected} canMutate={props.canMutate} onUpgrade={props.onUpgradeBuilding}>
          {selected.id === "forge" && forgeLevel > 0 && <div className="flex flex-wrap items-center justify-between gap-3 rounded-ui-control border border-ui-border-subtle bg-black/25 p-3 text-sm">
            <p>Fabrique des objets jusqu’au niveau {forgeProgression.maxItemLevel}.{forgeProgression.nextMaxItemLevel && <span className="block text-[13px] text-ui-text-muted">Prochain niveau de Forge : jusqu’au niveau {forgeProgression.nextMaxItemLevel}</span>}</p>
            <Button type="button" onClick={() => setSection("craft")}><Hammer aria-hidden="true" className="h-4 w-4" />Fabriquer</Button>
          </div>}
        </SelectedBuildingPanel>
        <AssignmentPanel view={view} canMutate={props.canMutate} onAllocate={props.onAllocateCitizen} />
      </div>
      <div data-testid="city-building-column" className="city-building-column order-2 xl:relative xl:min-h-0 xl:min-w-80 xl:flex-[1_1_0%] xl:self-stretch">
        <BuildingListPanel buildings={view.buildings} selectedId={selected.id} onSelect={setSelectedBuildingId} />
      </div>
    </div>
    <CityHistoryPanel view={history} onClear={props.onClearCityLogs} />
    </div>}
  </section>;
}
