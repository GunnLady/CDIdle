import type { Rarity } from "../../../shared/contracts/game";
import type { StorageVerdict } from "../../domain/storagePresentation";

export const rarityText: Record<Rarity, string> = {
  common: "text-[#eadabc]", uncommon: "text-emerald-400", rare: "text-blue-400", epic: "text-purple-400", legendary: "text-amber-400",
};

export const rarityEdge: Record<Rarity, string> = {
  common: "border-l-[#6d5b4b]", uncommon: "border-l-emerald-400", rare: "border-l-blue-400", epic: "border-l-purple-400", legendary: "border-l-amber-400",
};

export const verdictLabel: Record<StorageVerdict, string> = {
  better: "▲ Mieux", mixed: "◆ Mitigé", same: "= Pareil", worse: "▼ Moins bien", blocked: "Impossible",
};

export const verdictText: Record<StorageVerdict, string> = {
  better: "text-emerald-400", mixed: "text-amber-400", same: "text-[#b9a48d]", worse: "text-red-400", blocked: "text-[#a8937d]",
};

/** Shared look of the hero and category choices. */
export const choiceClass = (selected: boolean) => `cursor-pointer rounded-ui-control border px-2.5 focus-visible:outline-ui-focus ${selected
  ? "border-ui-accent bg-[#3a2513] text-ui-text"
  : "border-ui-border-subtle bg-black/25 text-[#b9a48d] hover:border-ui-border"}`;
