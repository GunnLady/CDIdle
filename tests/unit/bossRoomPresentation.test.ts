import { describe, expect, it } from "vitest";
import { createUndercityProgress } from "../../shared/domain/undercity-progression";
import { createBossRoomView } from "../../src/domain/bossRoomPresentation";
import { makeHero } from "../fixtures/game";

const view = (active: number, reserve: number, campLevel: number, highestFloorReached = 1) => {
  const heroes = Array.from({ length: active + reserve }, (_, index) => makeHero({ id: `h${index}`, isActive: index < active, currentHp: 20 }));
  return createBossRoomView({ heroes, campLevel, highestFloorReached, dungeonProgress: createUndercityProgress(heroes.map((hero) => hero.id)) });
};

describe("boss room notice (CDI-175)", () => {
  it("announces the next door from the first floor, with what is missing", () => {
    expect(view(2, 0, 0)).toMatchObject({ floor: 5, required: 3, present: 2, closed: false });
    expect(view(2, 0, 0)?.advice).toContain("Campement au niveau 1");
    expect(view(2, 0, 1)?.advice).toBe("En ville, recrutez un héros (200 or).");
    expect(view(3, 0, 1)).toMatchObject({ floor: 10, required: 4, present: 3 });
    expect(view(3, 0, 1)?.advice).toContain("Campement au niveau 2 (300 or et des matériaux)");
    expect(view(2, 1, 1)?.advice).toContain("ajoutez-le à l’équipe");
  });

  it("says nothing to a full party or once the rooms were beaten", () => {
    expect(view(4, 0, 2)).toBeNull();
    expect(view(1, 0, 0, 11)).toBeNull();
  });
});
