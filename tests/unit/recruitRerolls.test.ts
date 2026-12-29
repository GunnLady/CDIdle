import { describe, expect, it } from "vitest";
import { advanceRecruitRerolls, createRecruitRerolls, spendRecruitReroll, validateRecruitRerolls } from "../../shared/domain/recruit-rerolls";
import { createRecruitRerollView } from "../../src/domain/recruitmentPresentation";
import { applyIdleAuthority } from "../../supabase/functions/game-api/idle-authority";
import { applyTownCommand, initialTownState, migrateTownState } from "../../supabase/functions/game-api/town-authority";

const guild = () => {
  const state = initialTownState(42);
  state.buildings.guilde = 1;
  state.resources.gold = 500;
  return state;
};
const offer = () => applyTownCommand(guild(), { type: "hero.recruit_offer", commandId: "first" }).state;

describe("recruit rerolls", () => {
  it("gives one pull every 12 minutes, keeps the remainder and stops at 10", () => {
    const start = createRecruitRerolls();
    expect(start).toEqual({ available: 5, progressSeconds: 0 });
    expect(advanceRecruitRerolls(start, 719)).toEqual({ available: 5, progressSeconds: 719 });
    expect(advanceRecruitRerolls(advanceRecruitRerolls(start, 719), 1)).toEqual({ available: 6, progressSeconds: 0 });
    expect(advanceRecruitRerolls(start, 2 * 720 + 30)).toEqual({ available: 7, progressSeconds: 30 });
    expect(advanceRecruitRerolls(start, 30 * 24 * 3600)).toEqual({ available: 10, progressSeconds: 0 });
    expect(advanceRecruitRerolls(start, -50)).toEqual(start);
    expect(spendRecruitReroll({ available: 0, progressSeconds: 10 })).toBeNull();
    expect(validateRecruitRerolls(start)).toEqual([]);
    for (const wrong of [undefined, { available: 11, progressSeconds: 0 }, { available: -1, progressSeconds: 0 }, { available: 1, progressSeconds: 720 }]) {
      expect(validateRecruitRerolls(wrong)).not.toEqual([]);
    }
  });

  it("grows with the server clock, also after a long absence", () => {
    const from = "2026-12-29T10:00:00.000Z";
    const after = (now: string) => applyIdleAuthority({ ...guild(), recruitRerolls: { available: 0, progressSeconds: 0 } }, from, new Date(now)).state.recruitRerolls;
    expect(after("2026-12-29T10:12:00.000Z")).toEqual({ available: 1, progressSeconds: 0 });
    expect(after("2027-03-01T10:00:00.000Z")).toEqual({ available: 10, progressSeconds: 0 });
  });

  it("changes the candidate for exactly one pull and refuses at zero", () => {
    const first = offer();
    const second = applyTownCommand(first, { type: "hero.recruit_reroll", commandId: "second" });
    expect(second.state.pendingRecruit?.id).toBe("candidate-second");
    expect(second.state.pendingRecruit?.baseStats).not.toEqual(first.pendingRecruit?.baseStats);
    expect(second.state.recruitRerolls.available).toBe(4);
    expect(second.state.resources).toEqual(first.resources);

    const empty = { ...first, recruitRerolls: { available: 0, progressSeconds: 0 } };
    expect(() => applyTownCommand(empty, { type: "hero.recruit_reroll", commandId: "none" })).toThrow("no recruit reroll left");
    expect(() => applyTownCommand(guild(), { type: "hero.recruit_reroll", commandId: "closed" })).toThrow("recruit offer not found");
  });

  it("shows the declined candidate again for free, and a new one after recruiting", () => {
    const first = applyTownCommand(offer(), { type: "hero.recruit_change_look" }).state;
    const declined = applyTownCommand(first, { type: "hero.recruit_cancel" }).state;
    expect(declined.pendingRecruit).toBeNull();
    const again = applyTownCommand(declined, { type: "hero.recruit_offer", commandId: "again" }).state;
    expect(again.pendingRecruit).toEqual(first.pendingRecruit);
    expect(again).toMatchObject({ declinedRecruit: null, recruitRerolls: { available: 5 } });

    const recruited = applyTownCommand(again, { type: "hero.recruit_confirm" }).state;
    const next = applyTownCommand(recruited, { type: "hero.recruit_offer", commandId: "next" }).state;
    expect(next.pendingRecruit?.id).toBe("candidate-next");
  });

  it("changes only the look, for free, through all ten of them", () => {
    const first = offer();
    let state = first;
    const looks = new Set<number | undefined>();
    for (let index = 0; index < 10; index += 1) {
      state = applyTownCommand(state, { type: "hero.recruit_change_look" }).state;
      looks.add(state.pendingRecruit?.spriteIndex);
    }
    expect(looks.size).toBe(10);
    expect(state).toEqual(first);
    expect(applyTownCommand(first, { type: "hero.recruit_change_look" }).state.pendingRecruit)
      .toEqual({ ...first.pendingRecruit, spriteIndex: expect.any(Number) });
    expect(() => applyTownCommand(guild(), { type: "hero.recruit_change_look" })).toThrow("recruit offer not found");
  });

  it("loads a save from before the pulls without loss and gives it five", () => {
    const { recruitRerolls: _rerolls, ...before } = offer();
    const migrated = migrateTownState({ ...before, stateVersion: 7 });
    expect(migrated).toEqual({ ...before, stateVersion: 8, recruitRerolls: { available: 5, progressSeconds: 0 } });
  });

  it("tells how many pulls are left and when the next one comes", () => {
    expect(createRecruitRerollView({ available: 1, progressSeconds: 0 }, 0)).toEqual({ available: 1, countLabel: "1 tirage sur 10", nextLabel: "Prochain dans 12 min" });
    expect(createRecruitRerollView({ available: 0, progressSeconds: 600 }, 100)).toEqual({ available: 0, countLabel: "Aucun tirage", nextLabel: "Prochain dans 1 min" });
    expect(createRecruitRerollView({ available: 0, progressSeconds: 600 }, 120.7)).toMatchObject({ available: 1 });
    expect(createRecruitRerollView({ available: 9, progressSeconds: 0 }, 9999)).toMatchObject({ available: 10, nextLabel: "Réserve pleine" });
  });
});
