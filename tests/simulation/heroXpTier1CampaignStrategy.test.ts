import { describe, expect, it } from "vitest";
import { chooseCheckpoint } from "../helpers/simulatedPlayer";

const calm = { floor: 15, heroesDown: 0, vocationsPending: 0, newItems: 0 };

describe("simulated player at a checkpoint", () => {
  it.each(["optimized", "average"] as const)("%s goes on while nothing calls the party home", (strategy) => {
    expect(chooseCheckpoint(strategy, calm)).toBe("continue");
    expect(chooseCheckpoint(strategy, { ...calm, heroesDown: 1 })).toBe("return_to_town");
    expect(chooseCheckpoint(strategy, { ...calm, vocationsPending: 1 })).toBe("return_to_town");
    expect(chooseCheckpoint(strategy, { ...calm, floor: 50 })).toBe("return_to_town");
  });

  it("goes home for new gear when careful, after a boss when casual", () => {
    expect(chooseCheckpoint("optimized", { ...calm, newItems: 1 })).toBe("return_to_town");
    expect(chooseCheckpoint("average", { ...calm, newItems: 1 })).toBe("continue");
    expect(chooseCheckpoint("average", { ...calm, floor: 20 })).toBe("return_to_town");
  });
});
