/** Words that name a kind of item, never an object a hero can hold ("Luth" is a weapon, "Instrument" is not). */
const CATEGORY_NAMES: ReadonlySet<string> = new Set([
  "instrument", "arme", "armure", "accessoire", "bijou", "objet", "equipement", "main gauche", "main principale",
]);

const normalize = (name: string) => name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
  .replace(/\s+evoluti(f|ve)s?$/, "").trim();

/** True when the whole name is only a category; "Armure de cuir" names a real object. */
export function isCategoryName(name: string): boolean {
  const base = normalize(name);
  return CATEGORY_NAMES.has(base) || CATEGORY_NAMES.has(base.replace(/[sx]$/, ""));
}
