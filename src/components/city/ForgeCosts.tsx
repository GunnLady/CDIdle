import type { ForgeCostView } from "../../domain/forgePresentation";
import { rarityEdge, rarityText } from "../storage/storageStyles";

/** Gold and materials asked for, in the colour of their rarity; red is kept for what is missing. */
export default function ForgeCosts({ costs }: { costs: ForgeCostView[] }) {
  return <ul className="grid gap-1 sm:grid-cols-2" aria-label="Coût demandé">
    {costs.map((cost) => <li key={cost.id} className={`flex flex-wrap justify-between gap-x-2 rounded-ui-control border border-l-4 border-y-ui-border-subtle border-r-ui-border-subtle bg-black/25 px-2.5 py-1 text-sm ${rarityEdge[cost.rarity]}`}>
      <span className={`font-semibold ${rarityText[cost.rarity]}`}>{cost.name}</span>
      <span className={cost.missing > 0 ? "text-red-400" : "text-ui-text"}><strong className="font-mono">{cost.required}</strong> sur {cost.owned}{cost.missing > 0 && ` · il en manque ${cost.missing}`}</span>
    </li>)}
  </ul>;
}
