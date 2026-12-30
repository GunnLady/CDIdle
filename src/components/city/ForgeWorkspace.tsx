import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Check, Hammer, Lock } from "lucide-react";
import type { ItemBlueprint, Rarity, StoredForgeMaterialStack } from "../../../shared/contracts/game";
import { createForgeWorkspaceView, type ForgeHeroView } from "../../domain/forgePresentation";
import Button from "../../ui/primitives/Button";
import { choiceClass, rarityEdge, rarityText } from "../storage/storageStyles";
import { useFillHeight } from "../storage/useFillHeight";
import ForgeCatalog, { ForgeRecipeIcon } from "./ForgeCatalog";
import ForgeCosts from "./ForgeCosts";
import ForgeResult from "./ForgeResult";

interface ForgeWorkspaceProps {
  canMutate: boolean; materials: StoredForgeMaterialStack[]; blueprints: ItemBlueprint[];
  forgeLevel: number;
  gold: number;
  /** The party first: the first one is chosen by default. */
  heroes: ForgeHeroView[];
  pending?: { previewId: string; itemId: string; itemLevel?: number; offeredRarity: Rarity } | null;
  /** Final name and quality of the item just finished. */
  justForged?: string | null;
  onStart: (recipeId: string, heroId?: string) => void;
  onFinalize: (previewId: string, acceptUpgrade: boolean, chosenModifierStat?: string) => void;
  onCancel: (previewId: string) => void;
}

const titleClass = "text-[13px] font-bold uppercase tracking-widest text-[#ae8650]";

function Title({ children, aside }: { children: ReactNode; aside?: string }) {
  return <div className="mb-1 flex flex-wrap items-baseline justify-between gap-x-3"><h4 className={titleClass}>{children}</h4>{aside && <span className="text-[13px] text-[#a8937d]">{aside}</span>}</div>;
}

/** Crafting: the plans on one side, the anvil on the other with its button always in view. */
export default function ForgeWorkspace(props: ForgeWorkspaceProps) {
  const [selectedId, setSelectedId] = useState("");
  const [selectedHeroId, setSelectedHeroId] = useState<string>();
  // Phones show the anvil over the plans, once a plan is picked.
  const [opened, setOpened] = useState(false);
  const layout = useRef<HTMLDivElement>(null);
  const height = useFillHeight(layout, 430);
  const view = useMemo(() => createForgeWorkspaceView({
    materials: props.materials, blueprints: props.blueprints, selectedRecipeId: selectedId,
    heroes: props.heroes, selectedHeroId, gold: props.gold, forgeLevel: props.forgeLevel, pending: props.pending,
  }), [props.materials, props.blueprints, props.pending, props.forgeLevel, props.heroes, props.gold, selectedId, selectedHeroId]);
  const { pending, selectedRecipe: recipe } = view;
  const pendingId = pending?.previewId;
  const pendingItemId = pending?.itemId;
  // Finishing or giving up comes back to the same plan, even after a reload.
  useEffect(() => { if (pendingItemId) { setSelectedId(pendingItemId); setOpened(true); } }, [pendingItemId]);
  // Phones scroll the page: bring the item just forged into view.
  useEffect(() => {
    if (pendingId && globalThis.matchMedia?.("(max-width: 79.99rem)").matches) layout.current?.scrollIntoView?.({ block: "start" });
  }, [pendingId]);
  const craftAvailable = props.canMutate && view.baseAffordable && recipe?.unlocked && recipe.craftable && view.selectedHeroId !== undefined;
  const blockReason = !recipe?.unlocked ? recipe?.discoveryLabel
    : !recipe.craftable ? "Améliorez la Forge pour fabriquer cet objet."
      : !props.canMutate ? "Lecture seule" : null;

  return <div ref={layout} data-testid="forge-workspace" style={{ height }} className="grid gap-3 xl:grid-cols-[26rem_minmax(0,1fr)]">
    <ForgeCatalog recipes={view.recipes} selectedId={pending?.itemId ?? recipe?.id} locked={pending !== null} onSelect={(id) => { setSelectedId(id); setOpened(true); }} />
    <div className={`min-h-0 min-w-0 flex-col ${pending ? "flex max-xl:order-first" : `max-xl:fixed max-xl:inset-x-2 max-xl:bottom-2 max-xl:z-40 max-xl:max-h-[85dvh] ${opened ? "flex" : "hidden xl:flex"}`}`}>
      <section aria-label="Enclume" data-testid="forge-anvil" className="ui-panel-skin flex min-h-0 flex-1 flex-col gap-3 rounded-ui-panel border border-ui-border bg-ui-panel p-3 shadow-ui-panel">
        {/* The costs already say what is owned: phones and the forged item keep that room. */}
        {!pending && <div className="max-xl:hidden">
          <Title aside="Cadre doré : utilisés ici">Réserve</Title>
          <dl aria-label="Réserve de forge" className="flex flex-wrap gap-1">{view.stock.map((material) => <div key={material.id} className={`flex items-baseline gap-2 rounded-ui-control border border-l-4 px-2.5 py-1 text-[13px] ${rarityEdge[material.rarity]} ${material.needed ? "border-y-ui-accent border-r-ui-accent bg-[#3a2513]" : "border-y-ui-border-subtle border-r-ui-border-subtle bg-black/25"}`}>
            <dt className={`font-semibold ${rarityText[material.rarity]}`}>{material.name}</dt><dd className="font-mono text-[15px] font-bold">{material.count}</dd>
          </div>)}</dl>
        </div>}
        {/* A new item starts from fresh choices. */}
        {pending ? <Fragment key={pending.previewId}><ForgeResult pending={pending} canMutate={props.canMutate} onFinalize={props.onFinalize} onCancel={props.onCancel} /></Fragment>
          : recipe ? <>
            {props.justForged && <p role="status" className="flex shrink-0 items-center gap-2 rounded-ui-control border border-emerald-400/50 bg-emerald-950/60 px-2.5 py-1 text-sm font-semibold text-emerald-300"><Check aria-hidden="true" className="h-4 w-4 shrink-0" />{props.justForged} Il est dans le coffre.</p>}
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-ui-panel border border-ui-accent/50 bg-black/40 text-ui-accent"><ForgeRecipeIcon category={recipe.category} className="h-6 w-6" /></span>
              <div className="min-w-0"><h3 className="break-words font-serif text-xl font-bold text-[#f3e5ca]">{recipe.name}</h3><p className="text-[13px] text-[#caa050]">{recipe.categoryLabel} · Qualité de départ : {recipe.rarityLabel}</p></div>
            </div>
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto pr-1">
              {recipe.powerModelId === "level-bands-v1" && <div role="group" aria-label="Pour quel héros" className="flex flex-wrap items-center gap-1">
                <h4 className={`mr-2 ${titleClass}`}>Pour quel héros</h4>
                {view.heroes.map((hero) => <button key={hero.id} type="button" aria-pressed={hero.id === view.selectedHeroId} onClick={() => setSelectedHeroId(hero.id)} className={`min-h-10 text-sm font-bold ${choiceClass(hero.id === view.selectedHeroId)}`}>{hero.name} · niv. {hero.level}</button>)}
                {view.forgeLimitLabel && <span className="px-2 text-[13px] text-[#a8937d]">{view.forgeLimitLabel}</span>}
              </div>}
              <div>
                <Title aside={`Objet de niveau ${recipe.itemLevel}`}>Ce que vous obtiendrez</Title>
                <dl className="grid gap-x-6 sm:grid-cols-2">{recipe.facts.map((fact) => <div key={fact.label} className="flex justify-between gap-2 border-b border-ui-border-subtle py-0.5 text-sm"><dt className="text-[#b9a48d]">{fact.label}</dt><dd className="text-right font-bold">{fact.value}</dd></div>)}</dl>
                <p className="mt-1 text-[13px] text-[#a8937d]">La qualité se découvre après la fabrication : elle peut être meilleure.</p>
              </div>
              <p className="text-[13px] text-[#b9a48d]">{recipe.description}</p>
            </div>
            <div className="shrink-0 space-y-2 border-t border-ui-border-subtle pt-2">
              <div><Title aside="Dépensés dès la fabrication">Coût</Title><ForgeCosts costs={view.baseCosts} /></div>
              {blockReason && <p className="flex items-center gap-1.5 text-[13px] text-amber-300"><Lock aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />{blockReason}</p>}
              <Button type="button" block variant="primary" disabled={!craftAvailable} onClick={() => craftAvailable && props.onStart(recipe.id, recipe.powerModelId === "level-bands-v1" ? view.selectedHeroId : undefined)}><Hammer aria-hidden="true" className="h-4 w-4" />Forger</Button>
            </div>
          </> : <p className="text-sm text-ui-text-muted">Aucune recette disponible.</p>}
        {!pending && <Button type="button" className="shrink-0 xl:hidden" onClick={() => setOpened(false)}>Fermer</Button>}
      </section>
    </div>
  </div>;
}
