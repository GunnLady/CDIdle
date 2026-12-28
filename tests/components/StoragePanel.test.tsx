import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import StoragePanel from "../../src/components/StoragePanel";
import type { StoredItemInstance } from "../../shared/contracts/game";
import { equipItem } from "../../shared/domain/game-calculations";
import { makeHero } from "../fixtures/game";

afterEach(cleanup);

const stored = (instanceId: string, itemId = "starter_sword", rest: Partial<StoredItemInstance> = {}): StoredItemInstance => ({
  instanceId, itemId, itemLevel: 1, powerModelId: "legacy-fixed-v1", rarity: "common", ...rest,
});
const click = (name: string | RegExp, scope = screen as Pick<typeof screen, "getByRole">) => fireEvent.click(scope.getByRole("button", { name }));
const tick = (id: string) => fireEvent.click(within(screen.getByTestId(`storage-item-${id}`)).getByRole("checkbox"));
const names = () => within(screen.getByTestId("storage-item-list")).getAllByRole("listitem").map((row) => row.dataset.testid!.replace("storage-item-", ""));

describe("StoragePanel", () => {
  it("equips the chosen item on the chosen hero in one press", () => {
    const onEquipItem = vi.fn();
    render(<StoragePanel storedItems={[stored("sword"), stored("lute", "basic_lute", { itemLevel: 10 })]} heroes={[makeHero({ id: "h", name: "Ariane", level: 20 }), makeHero({ id: "g", name: "Borin", level: 20 })]} onEquipItem={onEquipItem} />);
    fireEvent.click(within(screen.getByTestId("storage-item-lute")).getAllByRole("button")[0]);
    const detail = screen.getByTestId("storage-item-detail");
    expect(within(detail).queryByRole("button", { name: /^Équiper|^Choisir/ })).not.toBeInTheDocument();
    click(/Borin/, within(detail));
    click("Équiper Borin", within(detail));
    expect(onEquipItem).toHaveBeenCalledExactlyOnceWith("g", "lute");
  });

  it("equips only one copy of identical items", () => {
    const onEquipItem = vi.fn();
    render(<StoragePanel storedItems={[stored("first"), stored("second")]} heroes={[makeHero({ id: "h", name: "Ariane" })]} onEquipItem={onEquipItem} />);
    expect(screen.getByTestId("storage-item-first")).toHaveTextContent("×2");
    click(/Ariane/, within(screen.getByRole("group", { name: "Comparer pour" })));
    click("Équiper Ariane");
    expect(onEquipItem).toHaveBeenCalledExactlyOnceWith("h", "first");
  });

  it("recycles the ticked items together, after one question", () => {
    const onRecycleItems = vi.fn();
    render(<StoragePanel storedItems={[stored("a"), stored("b"), stored("c", "wooden_shield", { rarity: "rare" }), stored("d", "basic_sword", { itemLevel: 10 })]} isForgeUnlocked onRecycleItems={onRecycleItems} />);
    tick("a");
    tick("c");
    const bar = screen.getByTestId("storage-recycle-bar");
    expect(bar).toHaveTextContent("3 objets");
    expect(bar).toHaveTextContent("dont 1 de qualité rare ou plus");
    expect(bar).toHaveTextContent("+7 Débris métalliques · +4 Métal raffiné");
    click("Recycler");
    expect(bar).toHaveTextContent("Recycler 3 objets ? C’est définitif.");
    click("Non");
    expect(onRecycleItems).not.toHaveBeenCalled();
    click("Recycler");
    tick("d");
    expect(screen.queryByRole("button", { name: "Oui, recycler" })).not.toBeInTheDocument();
    tick("d");
    click("Oui, recycler");
    expect(onRecycleItems).toHaveBeenCalledExactlyOnceWith(["c", "a", "b"]);
    expect(within(bar).queryByRole("status")).not.toBeInTheDocument();
  });

  it("ticks whole groups at once: no gain, unusable, or a rarity", () => {
    const onRecycleItems = vi.fn();
    const hero = equipItem(makeHero({ id: "h", name: "Ariane", level: 20 }), [stored("worn", "steel_sword", { itemLevel: 20 })], "worn");
    render(<StoragePanel storedItems={[
      stored("twin", "steel_sword", { itemLevel: 20 }), stored("later", "eclipse_heart_spellbook", { itemLevel: 33, rarity: "legendary" }),
      stored("shield", "wooden_shield", { rarity: "uncommon" }), stored("kept", "steel_sword", { itemLevel: 20, locked: true }),
    ]} heroes={[hero]} isForgeUnlocked onRecycleItems={onRecycleItems} />);
    const picks = within(screen.getByRole("group", { name: "Cocher pour recycler" }));
    const status = () => screen.queryByRole("status")?.textContent ?? "";
    expect(picks.getAllByRole("button").map((pick) => pick.textContent)).toEqual(["Sans gain 1", "Inutilisables 1", "Communs 1", "Inhabituels 1", "Légendaires 1"]);
    click(/^Sans gain/, picks);
    expect(picks.getByRole("button", { name: /^Sans gain/ })).toHaveAttribute("aria-pressed", "true");
    click(/^Inutilisables/, picks);
    expect(status()).toContain("2 objets dont 1 de qualité rare ou plus");
    click(/^Inutilisables/, picks);
    expect(status()).toMatch(/^1 objet →/);
    click(/^Inhabituels/, picks);
    expect(status()).toContain("dont 1 mieux pour un héros");
    click("Recycler");
    expect(onRecycleItems).not.toHaveBeenCalled();
    click("Oui, recycler");
    expect(onRecycleItems.mock.calls.map(([ids]) => [...ids].sort())).toEqual([["shield", "twin"]]);
  });

  it("splits identical items to protect or recycle only some of them", () => {
    const onRecycleItems = vi.fn();
    const onLockItems = vi.fn();
    const render3 = (locked: boolean) => <StoragePanel storedItems={[stored("a"), stored("b", "starter_sword", locked ? { locked: true } : {}), stored("c")]} isForgeUnlocked onRecycleItems={onRecycleItems} onLockItems={onLockItems} />;
    const { rerender } = render(render3(false));
    expect(names()).toEqual(["a"]);
    click("×3 Séparer");
    expect(names()).toEqual(["a", "b", "c"]);
    fireEvent.click(within(screen.getByTestId("storage-item-b")).getByRole("button", { name: /^Protéger/ }));
    expect(onLockItems).toHaveBeenCalledExactlyOnceWith(["b"], true);
    rerender(render3(true));
    expect([...names()].sort()).toEqual(["a", "b", "c"]);
    expect(within(screen.getByTestId("storage-item-b")).queryByRole("checkbox")).not.toBeInTheDocument();
    tick("c");
    expect(screen.getByRole("status")).toHaveTextContent(/^1 objet /);
    click("Regrouper");
    expect(screen.getByRole("button", { name: "×2 Séparer" })).toBeInTheDocument();
    // The line of two is half ticked, and only the ticked copy goes.
    expect(within(screen.getByTestId("storage-item-a")).getByRole<HTMLInputElement>("checkbox").indeterminate).toBe(true);
    click("Recycler");
    click("Oui, recycler");
    expect(onRecycleItems).toHaveBeenCalledExactlyOnceWith(["c"]);
  });

  it("offers only the groups that hold something to recycle", () => {
    const { rerender } = render(<StoragePanel storedItems={[stored("a")]} heroes={[makeHero({ id: "h", name: "Ariane" })]} isForgeUnlocked onRecycleItems={vi.fn()} />);
    expect(within(screen.getByRole("group", { name: "Cocher pour recycler" })).getAllByRole("button").map((pick) => pick.textContent)).toEqual(["Communs 1"]);
    rerender(<StoragePanel storedItems={[stored("a", "starter_sword", { locked: true })]} isForgeUnlocked onRecycleItems={vi.fn()} />);
    expect(screen.queryByRole("group", { name: "Cocher pour recycler" })).not.toBeInTheDocument();
  });

  it("asks again when other items are ticked, even as many", () => {
    render(<StoragePanel storedItems={[stored("a"), stored("b", "wooden_shield")]} isForgeUnlocked onRecycleItems={vi.fn()} />);
    tick("a");
    click("Recycler");
    tick("a");
    tick("b");
    expect(screen.queryByRole("button", { name: "Oui, recycler" })).not.toBeInTheDocument();
  });

  it("never recycles an item hidden by a filter", () => {
    const onRecycleItems = vi.fn();
    render(<StoragePanel storedItems={[stored("sword"), stored("shield", "wooden_shield")]} isForgeUnlocked onRecycleItems={onRecycleItems} />);
    tick("sword");
    tick("shield");
    click(/^Armes/);
    expect(screen.getByTestId("storage-recycle-bar")).toHaveTextContent("1 objet");
    click("Recycler");
    click("Oui, recycler");
    expect(onRecycleItems).toHaveBeenCalledExactlyOnceWith(["sword"]);
  });

  it("keeps protected items out of recycling and lets the player change it", () => {
    const onLockItems = vi.fn();
    render(<StoragePanel storedItems={[stored("kept", "starter_sword", { locked: true }), stored("free", "wooden_shield")]} isForgeUnlocked onRecycleItems={vi.fn()} onLockItems={onLockItems} />);
    const kept = within(screen.getByTestId("storage-item-kept"));
    expect(kept.queryByRole("checkbox")).not.toBeInTheDocument();
    expect(kept.getByRole("button", { name: "Protéger Épée de départ" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Protéger Bouclier en bois" })).toHaveAttribute("aria-pressed", "false");
    click("Protéger Épée de départ");
    tick("free");
    click("Protéger Bouclier en bois");
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(within(screen.getByTestId("storage-item-detail")).queryByRole("button", { name: /rotéger/ })).not.toBeInTheDocument();
    expect(onLockItems.mock.calls).toEqual([[["kept"], false], [["free"], true]]);
  });

  it("shows what the chosen hero wears, and the details of a worn item on click", () => {
    const hero = makeHero({ id: "h", name: "Ariane", level: 20, equipment: { mainHand: stored("worn", "steel_sword", { itemLevel: 20, rarity: "uncommon" }), offHand: null, armor: null, accessory: null } });
    render(<StoragePanel storedItems={[stored("shield", "wooden_shield")]} heroes={[hero]} />);
    const detail = screen.getByTestId("storage-item-detail");
    expect(within(detail).queryByRole("group", { name: "Équipement porté par Ariane" })).not.toBeInTheDocument();
    click(/Ariane/, within(screen.getByRole("group", { name: "Comparer pour" })));
    const gear = within(within(detail).getByRole("group", { name: "Équipement porté par Ariane" }));
    expect(gear.getAllByRole("button").map((slot) => slot.textContent)).toEqual(["Main principaleÉpée en acier", "Main gaucheVide", "ArmureVide", "AccessoireVide"]);
    expect(gear.getByRole("button", { name: /Armure/ })).toBeDisabled();
    click(/Épée en acier/, gear);
    expect(within(detail).getByRole("heading")).toHaveTextContent("Épée en acier");
    expect(detail).toHaveTextContent("Porté par Ariane · Inhabituelle · niveau 20");
    expect(detail).toHaveTextContent("Vitesse d’attaque");
    expect(within(detail).queryByRole("button", { name: /^Équiper/ })).not.toBeInTheDocument();
    click(/Épée en acier/, gear);
    expect(within(detail).getByRole("heading")).toHaveTextContent("Bouclier en bois");
    click(/Épée en acier/, gear);
    fireEvent.click(within(screen.getByTestId("storage-item-shield")).getAllByRole("button")[0]);
    expect(within(detail).getByRole("heading")).toHaveTextContent("Bouclier en bois");
  });

  it("shows the gear of a hero even when the chest is empty", () => {
    render(<StoragePanel storedItems={[]} heroes={[makeHero({ id: "h", name: "Ariane", equipment: { mainHand: stored("worn"), offHand: null, armor: null, accessory: null } })]} />);
    click(/Ariane/, within(screen.getByRole("group", { name: "Comparer pour" })));
    const detail = within(screen.getByTestId("storage-item-detail"));
    click(/Épée de départ/, detail);
    expect(detail.getByRole("heading")).toHaveTextContent("Épée de départ");
  });

  it("searches, filters, sorts and resets", () => {
    render(<StoragePanel storedItems={[stored("basic", "basic_sword", { itemLevel: 10, rarity: "legendary" }), stored("starter"), stored("steel", "steel_sword", { itemLevel: 20, rarity: "uncommon" }), stored("shield", "wooden_shield")]} />);
    const change = (role: string, name: string, value: string) => fireEvent.change(screen.getByRole(role, { name }), { target: { value } });
    change("combobox", "Trier", "name");
    expect(names()).toEqual(["shield", "starter", "steel", "basic"]);
    change("combobox", "Trier", "requiredLevel");
    expect(names().slice(0, 2)).toEqual(["steel", "basic"]);
    click(/^Main gauche/);
    expect(names()).toEqual(["shield"]);
    click(/^Tout/);
    click(/^Filtres/);
    change("combobox", "Niveau requis", "16-20");
    expect(names()).toEqual(["steel"]);
    expect(screen.getByRole("button", { name: "Filtres · 1" })).toBeInTheDocument();
    change("searchbox", "Rechercher un objet", "introuvable");
    expect(screen.getByText("Aucun objet ne correspond aux filtres.")).toBeInTheDocument();
    click("Réinitialiser les filtres");
    expect(names()).toHaveLength(4);
  });

  it("only lets the player look around in read-only mode", () => {
    render(<StoragePanel storedItems={[stored("sword")]} heroes={[makeHero({ id: "h", name: "Ariane" })]} isForgeUnlocked onEquipItem={vi.fn()} onRecycleItems={vi.fn()} onLockItems={vi.fn()} canMutate={false} />);
    click(/Ariane/, within(screen.getByRole("group", { name: "Comparer pour" })));
    expect(screen.getByTestId("storage-item-detail")).toHaveTextContent("Pour Ariane");
    for (const name of ["Équiper Ariane", /^Protéger/, /^Communs/]) expect(screen.getByRole("button", { name })).toBeDisabled();
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
  });

  it("explains why a hero on expedition cannot be equipped", () => {
    render(<StoragePanel storedItems={[stored("sword")]} heroes={[makeHero({ id: "h", name: "Ariane" })]} onEquipItem={vi.fn()} lockedHeroIds={["h"]} />);
    click(/Ariane/, within(screen.getByRole("group", { name: "Comparer pour" })));
    expect(screen.getByText("Équipement verrouillé pendant l’expédition")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Équiper Ariane" })).toBeDisabled();
  });

  it("offers recycling and materials only once the forge is built", () => {
    const materials = [{ materialId: "rat_king_mark", rarity: "epic" as const, count: 3 }];
    const { rerender } = render(<StoragePanel storedItems={[stored("sword")]} onRecycleItems={vi.fn()} forgeMaterials={materials} />);
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    expect(screen.queryByText(/Marque du Roi/)).not.toBeInTheDocument();
    rerender(<StoragePanel storedItems={[stored("sword")]} onRecycleItems={vi.fn()} forgeMaterials={materials} isForgeUnlocked />);
    expect(screen.getByRole("checkbox")).toBeInTheDocument();
    expect(screen.getByText(/Marque du Roi 3/)).toBeInTheDocument();
  });

  it("says when the chest is empty", () => {
    render(<StoragePanel storedItems={[]} />);
    expect(screen.getByText("Votre coffre est vide.")).toBeInTheDocument();
    expect(screen.queryByTestId("storage-item-detail")).not.toBeInTheDocument();
  });
});
