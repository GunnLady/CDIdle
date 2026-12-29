import type { StoredForgeMaterialStack } from "../../shared/contracts/game";
import { FORGE_MATERIALS } from "../utils/gameCalculations";

export interface ForgeMaterialView {
  id: string;
  name: string;
  description: string;
  count: number;
}

export function createForgeMaterialReserveView(stacks: StoredForgeMaterialStack[]) {
  const counts = new Map(stacks.map((stack) => [stack.materialId, stack.count]));
  const materialView = (material: (typeof FORGE_MATERIALS)[number]): ForgeMaterialView => ({
    id: material.id,
    name: material.name,
    description: material.description,
    count: counts.get(material.id) ?? 0,
  });
  return {
    materials: FORGE_MATERIALS.filter((material) => material.category !== "boss").map(materialView),
    bossComponents: FORGE_MATERIALS.filter((material) => material.category === "boss" && material.sourceBoss).map(materialView),
  };
}
