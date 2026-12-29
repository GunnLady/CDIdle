import { useState, type ReactNode } from "react";
import type { EquipmentSlot, HeroEquipmentView } from "../../domain/heroEquipmentPresentation";
import type { SelectedHeroView } from "../../domain/heroPresentation";
import type { HeroSkillsView, HeroSkillView } from "../../domain/heroSkillPresentation";
import EmptySlot from "../../ui/components/EmptySlot";
import Button from "../../ui/primitives/Button";
import HeroFace from "../HeroFace";
import StorageHeroGear from "../storage/StorageHeroGear";
import { choiceClass, rarityText } from "../storage/storageStyles";
import Gauge from "./Gauge";

export type HeroSheetTab = "stats" | "skills";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return <section><h4 className="mb-1 text-[13px] font-bold uppercase tracking-widest text-[#ae8650]">{title}</h4>{children}</section>;
}

function Facts({ items }: { items: Array<{ label: string; value: string | number }> }) {
  return <dl className="grid gap-x-6 sm:grid-cols-2">{items.map((item, index) => <div key={`${item.label}-${index}`} className="flex justify-between gap-2 border-b border-ui-border-subtle py-0.5 text-sm">
    <dt className="text-[#b9a48d]">{item.label}</dt><dd className="text-right font-mono font-bold">{item.value}</dd>
  </div>)}</dl>;
}

function SkillList({ title, skills }: { title: string; skills: HeroSkillView[] }) {
  return <Section title={title}>{skills.length === 0
    ? <p className="text-sm text-[#a8937d]">Aucune</p>
    : <ul className="space-y-1.5">{skills.map((skill) => <li key={skill.id} className="rounded-ui-control border border-ui-border-subtle bg-black/25 px-2.5 py-1.5 text-[13px] leading-snug">
      <strong className="block text-sm">{skill.name}</strong>
      <span className="block text-purple-300">{skill.resourceLabel}</span>
      <span className="block text-[#b9a48d]">{skill.description}</span>
      {(skill.effectSummary || skill.targetLabel) && <span className="block text-[#d9a875]">{[skill.effectSummary, skill.targetLabel].filter(Boolean).join(" · ")}</span>}
    </li>)}</ul>}</Section>;
}

const link = "min-h-8 cursor-pointer px-1 text-[13px] underline focus-visible:outline-ui-focus disabled:cursor-default disabled:opacity-50";

/** Dismissal is final: it is asked twice, and one instance per hero never carries the question over. */
function DismissHero({ heroName, canMutate, lockReason, onDismiss }: { heroName: string; canMutate: boolean; lockReason?: string; onDismiss: () => void }) {
  const [asking, setAsking] = useState(false);
  if (!asking || !canMutate) return <button type="button" disabled={!canMutate} title={lockReason} className={`${link} text-[#a8937d] enabled:hover:text-red-400`} onClick={() => setAsking(true)}>Congédier…</button>;
  // « Non » takes the place of « Congédier », so that a double click dismisses nobody.
  return <span role="group" aria-label={`Congédier ${heroName}`} className="text-[13px]">Partir pour toujours ?{" "}
    <button type="button" className={`${link} font-bold text-red-400`} onClick={() => { setAsking(false); onDismiss(); }}>Oui, congédier</button>
    <button type="button" className={`${link} min-w-[4.75rem] text-right`} onClick={() => setAsking(false)}>Non</button>
  </span>;
}

/** One hero: who they are and their state always in view, then their equipment and the details asked for. */
export default function HeroSheet({ hero, equipment, skills, tab, viewedSlot, opened, canMutate, lockReason, onTab, onViewSlot, onUnequip, onOpenStorage, onDismiss, onClose }: {
  hero: SelectedHeroView | null;
  equipment: HeroEquipmentView | null;
  skills: HeroSkillsView | null;
  tab: HeroSheetTab;
  viewedSlot: EquipmentSlot | null;
  /** False when nobody was picked: phones then keep the list free. */
  opened: boolean;
  canMutate: boolean;
  lockReason?: string;
  onTab: (tab: HeroSheetTab) => void;
  onViewSlot: (slot: EquipmentSlot | null) => void;
  onUnequip?: (slot: EquipmentSlot) => void;
  onOpenStorage?: () => void;
  onDismiss: () => void;
  onClose: () => void;
}) {
  const frame = "ui-panel-skin flex min-h-0 flex-1 flex-col gap-2 rounded-ui-panel border border-ui-border bg-ui-panel p-3 shadow-ui-panel";
  if (!hero || !equipment || !skills) return <section data-testid="selected-hero-panel" aria-label="Fiche du héros" className={`${frame} max-xl:hidden`}><EmptySlot className="min-h-32 flex-1">Recrutez un aventurier pour consulter sa fiche.</EmptySlot></section>;

  const worn = equipment.slots.find((slot) => slot.key === viewedSlot && slot.item);
  const item = worn?.item;
  const vitals = <>
    <Gauge label="PV" value={hero.currentHp} max={hero.maxHp} color={hero.currentHp <= hero.maxHp / 4 ? "bg-red-500" : "bg-emerald-500"} />
    <Gauge label="PM" value={hero.currentMana} max={hero.maxMana} color="bg-sky-500" />
  </>;
  const experience = <Gauge label="Expérience" value={hero.isMaxLevel ? 1 : hero.xp} max={hero.isMaxLevel ? 1 : hero.xpNeeded} color="bg-amber-500" text={hero.isMaxLevel ? "Niveau maximum" : undefined} />;
  /** Roomy screens show both parts, whatever the tab. */
  const partClass = (id: HeroSheetTab, display: string, roomyDisplay: string) => tab === id ? display : `hidden ${roomyDisplay}`;
  const tabClass = (id: HeroSheetTab) => `min-h-10 roomy:hidden text-sm font-bold ${choiceClass(!item && tab === id)}`;

  return <div className={`min-h-0 flex-col max-xl:fixed max-xl:inset-x-2 max-xl:bottom-2 max-xl:z-40 max-xl:max-h-[85dvh] ${opened ? "flex" : "hidden xl:flex"}`}>
    <section data-testid="selected-hero-panel" aria-label={`Fiche de ${hero.name}`} className={frame}>
      <div className="flex items-center gap-3">
        <HeroFace hero={hero.portrait} className="h-20 w-20 sm:h-24 sm:w-24" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-x-3">
            <h3 className="break-words font-serif text-xl font-bold text-[#f3e5ca]">{hero.name}</h3>
            <span key={hero.id} className="ml-auto"><DismissHero heroName={hero.name} canMutate={canMutate} lockReason={lockReason} onDismiss={onDismiss} /></span>
          </div>
          <p className="text-[13px] text-[#caa050]">{hero.identityLabel} · {hero.statusLabel}</p>
          <div className="mt-1.5 hidden gap-4 sm:flex">{vitals}{experience}</div>
        </div>
      </div>
      <div className="space-y-1 sm:hidden"><div className="flex gap-3">{vitals}</div>{experience}</div>
      {lockReason && <p role="status" className="rounded-ui-control border border-amber-800/50 bg-amber-950/30 px-2 py-1 text-center text-[13px] font-semibold text-amber-300">{lockReason}</p>}
      <div data-testid="hero-equipment-panel"><StorageHeroGear
        hero={{ heroName: hero.name, gear: equipment.slots.map(({ key, label, item: wornItem, heldWeapon }) => ({ slot: key, label, item: wornItem, heldWeapon })) }}
        viewedSlot={item ? viewedSlot : null}
        targetSlot={null}
        className="lg:grid-cols-4"
        onView={(slot) => onViewSlot(slot === viewedSlot ? null : slot)}
      /></div>
      <div className="flex min-h-10 flex-wrap items-center gap-1">
        <button type="button" aria-pressed={!item && tab === "stats"} onClick={() => onTab("stats")} className={tabClass("stats")}>Caractéristiques</button>
        <button type="button" aria-pressed={!item && tab === "skills"} onClick={() => onTab("skills")} className={tabClass("skills")}>Compétences</button>
        {item && <button type="button" onClick={() => onViewSlot(null)} className={`${link} hidden roomy:block`}>Retour à la fiche</button>}
        {onOpenStorage && <button type="button" onClick={onOpenStorage} className={`${link} ml-auto text-ui-accent`}>Changer l’équipement au Coffre</button>}
      </div>
      <div data-testid="hero-sheet-details" className="min-h-0 flex-1 overflow-y-auto pr-1">
        {worn && item ? <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div><strong className={`break-words text-base ${item.rarity ? rarityText[item.rarity] : ""}`}>{item.name}</strong><p className="text-[13px] text-[#a8937d]">{[worn.label, item.rarityLabel].filter(Boolean).join(" · ")}</p></div>
            {onUnequip && <Button type="button" size="sm" className="text-[13px]!" variant="danger" disabled={!canMutate} onClick={() => onUnequip(worn.key)}>Retirer</Button>}
          </div>
          <Facts items={[...item.facts, ...item.modifiers]} />
          {item.description && <p className="text-[13px] text-[#b9a48d]">{item.description}</p>}
        </div> : <div className="space-y-3">
          <div className={`space-y-3 ${partClass("stats", "", "roomy:block")}`}>
            <div className="grid grid-cols-4 gap-1 sm:grid-cols-7">{hero.attributes.map((attribute) => <div key={attribute.key} title={attribute.isPrimary ? `${attribute.name} (principale)` : attribute.name} className={`rounded-ui-control border py-1 text-center leading-tight ${attribute.isPrimary ? "border-ui-accent bg-[#3a2513]" : "border-ui-border-subtle bg-black/25"}`}>
              <span className="block text-[13px] text-[#a8937d]"><span>{attribute.short}</span>{attribute.isPrimary && " ★"}</span><strong className="font-mono text-base">{attribute.value}</strong>
            </div>)}</div>
            <Section title="Combat"><Facts items={hero.combatStats} /></Section>
          </div>
          <div data-testid="hero-skills-panel" className={`gap-3 lg:grid-cols-2 ${partClass("skills", "grid", "roomy:grid")}`}>
            <SkillList title="Compétences actives" skills={skills.active} /><SkillList title="Compétences passives" skills={skills.passive} />
          </div>
          <div className={`space-y-3 ${partClass("stats", "", "roomy:block")}`}>
            {hero.resistances.length > 0 && <Section title="Résistances"><Facts items={hero.resistances} /></Section>}
            {hero.descriptions.map((entry) => <p key={entry.label} className="text-[13px] text-[#b9a48d]"><strong className="text-[#caa050]">{entry.label} :</strong> {entry.description}</p>)}
          </div>
        </div>}
      </div>
      <Button type="button" className="shrink-0 xl:hidden" onClick={onClose}>Fermer</Button>
    </section>
  </div>;
}
