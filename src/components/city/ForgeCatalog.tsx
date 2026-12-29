import { useState } from "react";
import { Gem, Lock, Search, Shield, Shirt, Swords } from "lucide-react";
import { filterForgeRecipes, FORGE_CATEGORIES, type ForgeCategory, type ForgeRecipeView } from "../../domain/forgePresentation";
import Panel from "../../ui/components/Panel";
import Button from "../../ui/primitives/Button";
import { choiceClass } from "../storage/storageStyles";

export function ForgeRecipeIcon({ category, className = "h-5 w-5" }: { category: ForgeRecipeView["category"]; className?: string }) {
  const Icon = { weapon: Swords, offhand: Shield, armor: Shirt, accessory: Gem }[category];
  return <Icon aria-hidden="true" className={className} />;
}

/** The plans, only the known ones at first; `locked` while an item waits to be finished. */
export default function ForgeCatalog({ recipes, selectedId, locked, onSelect }: {
  recipes: ForgeRecipeView[]; selectedId?: string; locked: boolean; onSelect: (id: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<ForgeCategory>("all");
  const [knownOnly, setKnownOnly] = useState(true);
  const visible = filterForgeRecipes(recipes, query, category, knownOnly);
  return <Panel compact title="Livre des plans" subtitle={`${recipes.filter((recipe) => recipe.unlocked).length} sur ${recipes.length} découverts`} testId="forge-catalog" className="flex min-h-0 flex-col" contentClassName="flex min-h-0 flex-1 flex-col gap-2">
    <div className="flex gap-1">
      <label className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-ui-control border border-ui-border-subtle bg-black/30 px-2.5 text-[#a8937d] focus-within:border-ui-accent">
        <Search aria-hidden="true" className="h-4 w-4 shrink-0" />
        <input type="search" aria-label="Rechercher un plan" placeholder="Rechercher…" value={query} onChange={(event) => setQuery(event.target.value)} className="min-w-0 flex-1 bg-transparent text-sm text-ui-text outline-none" />
      </label>
      <button type="button" aria-pressed={!knownOnly} title="Montrer aussi les plans à découvrir" onClick={() => setKnownOnly(!knownOnly)} className={`flex shrink-0 items-center gap-1.5 text-[13px] font-semibold ${choiceClass(!knownOnly)}`}><Lock aria-hidden="true" className="h-3.5 w-3.5" />À découvrir</button>
    </div>
    <div role="group" aria-label="Familles de plans" className="grid shrink-0 grid-cols-6 gap-px overflow-hidden rounded-ui-control border border-ui-border-subtle bg-ui-border-subtle sm:flex">
      {FORGE_CATEGORIES.map((entry) => <button key={entry.id} type="button" aria-pressed={category === entry.id} onClick={() => setCategory(entry.id)} className={`col-span-2 min-h-10 min-w-0 flex-auto cursor-pointer px-1 text-[13px] font-semibold leading-tight nth-[n+4]:col-span-3 focus-visible:-outline-offset-2 focus-visible:outline-ui-focus ${category === entry.id ? "bg-[#5a3a17] text-ui-text" : "bg-[#160f0a] text-[#b9a48d] hover:bg-[#3a2513]"}`}>{entry.label}</button>)}
    </div>
    <p role="status" className="sr-only">{visible.length} plan{visible.length > 1 ? "s" : ""} affiché{visible.length > 1 ? "s" : ""}</p>
    {locked && <p className="text-[13px] text-amber-300">Finissez l’objet en cours pour choisir un autre plan.</p>}
    {visible.length > 0 ? <ul data-testid="forge-plan-list" className="min-h-0 flex-1 space-y-1 xl:overflow-y-auto xl:pr-1">{visible.map((recipe) => {
      const selected = recipe.id === selectedId;
      return <li key={recipe.id}><button type="button" disabled={locked} aria-pressed={selected} aria-label={`${recipe.name} · ${recipe.unlocked ? "plan connu" : "plan à découvrir"}`} onClick={() => onSelect(recipe.id)} className={`flex min-h-12 w-full items-center gap-2.5 py-1 text-left leading-tight disabled:cursor-default ${locked && !selected ? "opacity-50" : ""} ${choiceClass(selected)}`}>
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-ui-control border border-ui-border-subtle bg-black/40 ${recipe.unlocked ? "text-ui-accent" : "text-[#6d5b4b]"}`}><ForgeRecipeIcon category={recipe.category} /></span>
        <span className="min-w-0 flex-1"><strong className={`block break-words text-[15px] ${recipe.unlocked ? "text-ui-text" : "text-[#a8937d]"}`}>{recipe.name}</strong><span className="block text-[13px] text-[#a8937d]">{recipe.categoryLabel}</span></span>
        {!recipe.unlocked && <span className="flex shrink-0 items-center gap-1 text-[13px] text-[#a8937d]"><Lock aria-hidden="true" className="h-3.5 w-3.5" />À découvrir</span>}
      </button></li>;
    })}</ul> : <div className="rounded-ui-panel border border-dashed border-ui-border p-4 text-center">
      <p className="text-sm text-ui-text-muted">Aucun plan ne correspond à ces filtres.</p>
      <Button className="mt-3" variant="ghost" onClick={() => { setQuery(""); setCategory("all"); setKnownOnly(false); }}>Voir tous les plans</Button>
    </div>}
  </Panel>;
}
