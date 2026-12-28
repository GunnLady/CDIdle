import { Search } from "lucide-react";
import { useState } from "react";
import {
  countExtraStorageFilters,
  countStorageItems,
  defaultStorageFilters,
  hasActiveStorageFilters,
  type StorageFilters,
  type StorageHeroView,
  type StorageLevelRange,
  type StorageRowView,
  type StorageSortKey,
} from "../../domain/storagePresentation";
import Button from "../../ui/primitives/Button";
import Select from "../../ui/primitives/Select";
import TextField from "../../ui/primitives/TextField";
import HeroFace from "../HeroFace";
import { choiceClass } from "./storageStyles";

const categories = [["all", "Tout"], ["weapon", "Armes"], ["offhand", "Main gauche"], ["armor", "Armures"], ["accessory", "Accessoires"]] as const;
const rarities = [["common", "Commune"], ["uncommon", "Inhabituelle"], ["rare", "Rare"], ["epic", "Épique"], ["legendary", "Légendaire"]] as const;
const levelRanges = ["1-5", "6-10", "11-15", "16-20", "21-25", "26-30", "31-35", "36-40"] as const;

export default function StorageToolbar({ rows, heroes, heroId, filters, onHeroChange, onChange }: {
  rows: StorageRowView[];
  heroes: StorageHeroView[];
  heroId: string | null;
  filters: StorageFilters;
  onHeroChange: (heroId: string | null) => void;
  onChange: (filters: StorageFilters) => void;
}) {
  const [extraOpen, setExtraOpen] = useState(false);
  const update = <Key extends keyof StorageFilters>(key: Key, value: StorageFilters[Key]) => onChange({ ...filters, [key]: value });
  const extraCount = countExtraStorageFilters(filters);
  return <div data-testid="storage-toolbar" className="flex flex-col gap-1.5">
    <div className="flex items-end gap-1.5">
    {heroes.length > 0 && <div role="group" aria-label="Comparer pour" className="flex min-w-0 flex-1 flex-wrap gap-1.5">
      <button type="button" aria-pressed={heroId === null} onClick={() => onHeroChange(null)} className={`min-h-11 text-sm font-bold ${choiceClass(heroId === null)}`}>Tous les héros</button>
      {heroes.map((hero) => <button key={hero.heroId} type="button" aria-pressed={heroId === hero.heroId} onClick={() => onHeroChange(hero.heroId)} className={`flex min-h-11 items-center gap-2 py-0 pl-0! text-left leading-tight ${choiceClass(heroId === hero.heroId)}`}>
        <HeroFace hero={hero.portrait} />
        <span><strong className="block text-sm">{hero.heroName}</strong><span className="block text-[13px]">{hero.identityLabel}</span></span>
      </button>)}
    </div>}
      <button type="button" aria-expanded={extraOpen} aria-controls="storage-extra-filters" onClick={() => setExtraOpen((open) => !open)} className={`ml-auto min-h-10 shrink-0 text-sm ${choiceClass(extraOpen || extraCount > 0)}`}>Filtres{extraCount > 0 ? ` · ${extraCount}` : ""}</button>
    </div>
    <div className="flex flex-wrap items-center gap-1.5">
      <div role="group" aria-label="Catégorie" className="flex flex-wrap gap-1">
        {categories.map(([id, label]) => <button key={id} type="button" aria-pressed={filters.itemType === id} onClick={() => update("itemType", id)} className={`min-h-10 text-sm ${choiceClass(filters.itemType === id)}`}>
          {label} <span className="font-mono text-[13px]">{countStorageItems(id === "all" ? rows : rows.filter((row) => row.itemType === id))}</span>
        </button>)}
      </div>
      <TextField wrapperClassName="min-w-36 flex-1" aria-label="Rechercher un objet" type="search" className="min-h-10! py-1!" placeholder="Rechercher…" value={filters.searchTerm} onChange={(event) => update("searchTerm", event.target.value)} leading={<Search className="h-4 w-4" />} />
      <Select wrapperClassName="w-44" className="min-h-10! py-1!" aria-label="Trier" value={filters.sortKey} onChange={(event) => update("sortKey", event.target.value as StorageSortKey)}>
        <option value="best">Meilleurs d’abord</option><option value="rarity">Par rareté</option><option value="requiredLevel">Par niveau</option><option value="name">Par nom</option>
      </Select>
    </div>
    <div id="storage-extra-filters" hidden={!extraOpen} className={extraOpen ? "flex flex-wrap items-center gap-1.5" : undefined}>
      <Select wrapperClassName="w-48" aria-label="Rareté" value={filters.rarity} onChange={(event) => update("rarity", event.target.value as StorageFilters["rarity"])}><option value="all">Toutes les raretés</option>{rarities.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</Select>
      <Select wrapperClassName="w-48" aria-label="Niveau requis" value={filters.levelRange} onChange={(event) => update("levelRange", event.target.value as StorageLevelRange)}><option value="all">Tous les niveaux</option>{levelRanges.map((range) => <option key={range} value={range}>Niveaux {range.replace("-", "–")}</option>)}</Select>
      <Button type="button" size="sm" className="text-[13px]!" disabled={!hasActiveStorageFilters(filters)} onClick={() => onChange({ ...defaultStorageFilters })}>Réinitialiser</Button>
    </div>
  </div>;
}
