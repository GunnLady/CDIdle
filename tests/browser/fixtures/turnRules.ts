import type { CanonicalDungeonEncounterRecord } from "../../../shared/contracts/authoritative";
import { UNDERCITY_ZONES } from "../../../shared/domain/undercity";

const BLUEPRINTS = UNDERCITY_ZONES.flatMap((zone) => [...zone.encounters, zone.elite, zone.boss]);

/**
 * Ways a fight contradicts the turn rules of the authoritative resolver, so that
 * a handwritten trace cannot pass for a real one (CDI-159): the formation of the
 * zone, an intention per living enemy before anyone acts, then every standing
 * hero once in party order, then every living enemy once in formation order.
 */
export function findTurnRuleBreaches(record: CanonicalDungeonEncounterRecord): string[] {
  const breaches: string[] = [];
  const blueprint = BLUEPRINTS.find(({ id }) => id === record.initialActors?.b);
  const enemies = record.enemies ?? [];
  const names = (members: ReadonlyArray<{ name: string; role?: string }>) => members.map(({ name, role }) => `${name}/${role}`).join();
  if (!blueprint || names(blueprint.members) !== names(enemies)) breaches.push("formation");

  const party = record.initialActors?.h.map(([id]) => id) ?? [];
  const order = [...party, ...enemies.map(({ id }) => id)];
  const down = new Set(record.initialActors?.h.filter((hero) => hero[2] <= 0).map(([id]) => id));
  const rounds = Math.max(0, ...record.transcript.map((event) => Number(event.round ?? 0)));
  for (let round = 1; round <= rounds; round += 1) {
    const events = record.transcript.filter((event) => event.round === round);
    const standing = enemies.map(({ id }) => id).filter((id) => !down.has(id));
    const announced = events.filter((event) => event.type === "enemy.intent").map((event) => String(event.monsterId));
    if (announced.join() !== standing.join() || events.slice(0, announced.length).some((event) => event.type !== "enemy.intent")) {
      breaches.push(`round ${round}: intentions`);
    }
    const turns: string[] = [];
    const skipped = new Set<string>();
    for (const event of events) {
      if (event.type === "enemy.intent" || event.type.startsWith("encounter.")) continue;
      const actor = String(event.type.startsWith("enemy.") || event.type === "hero.defeated" ? event.monsterId : event.heroId);
      if (turns.at(-1) !== actor) turns.push(actor);
      if (event.enemyHp === 0) { down.add(String(event.monsterId)); skipped.add(String(event.monsterId)); }
      if (event.type === "hero.defeated") down.add(String(event.heroId));
    }
    const ranks = turns.map((actor) => order.indexOf(actor));
    if (ranks.some((rank, index) => rank < 0 || (index > 0 && rank <= ranks[index - 1]))) breaches.push(`round ${round}: turn order`);
    const over = enemies.every(({ id }) => down.has(id)) || party.every((id) => down.has(id));
    const missing = order.filter((actor) => !turns.includes(actor) && !down.has(actor) && !skipped.has(actor));
    if (!over && missing.length > 0) breaches.push(`round ${round}: ${missing.join()} did not act`);
  }
  return breaches;
}
