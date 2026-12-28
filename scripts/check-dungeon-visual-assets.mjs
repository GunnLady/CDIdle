import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { inflateSync } from "node:zlib";
import { UNDERCITY_ZONES } from "../shared/domain/undercity.ts";
import { UNDERCITY_ZONE_VISUAL_PACKS } from "../src/assets/undercityVisualManifest.ts";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const undercityDirectory = join(projectRoot, "public", "assets", "images", "dungeon", "undercity");
const encounterDirectory = join(projectRoot, "src", "assets", "images", "dungeon", "encounters");
const sceneBudgetBytes = 2 * 1024 * 1024;
const combatHeroLimit = 4;

const encounterManifest = [
  { file: "challenge-trap-v1.png", width: 768, height: 512, alpha: true },
  { file: "challenge-enigma-v1.png", width: 768, height: 512, alpha: true },
  { file: "challenge-ritual-v1.png", width: 768, height: 512, alpha: true },
  { file: "challenge-obstacle-v1.png", width: 768, height: 512, alpha: true },
  { file: "challenge-negotiation-v2.png", width: 1320, height: 352, alpha: true },
  { file: "treasure-chest-open-v4.png", width: 640, height: 585, alpha: true },
  { file: "treasure-chest-gold-v1.png", width: 640, height: 585, alpha: true },
  { file: "rest-camp-v2.png", width: 768, height: 512, alpha: true },
  { file: "treasure-vault-background-v2.jpg", width: 1536, height: 658, alpha: false },
  { file: "rest-chamber-background-v1.jpg", width: 1536, height: 658, alpha: false },
];

const encounterScenes = {
  treasure: ["treasure-vault-background-v2.jpg", "treasure-chest-open-v4.png"],
  "treasure-gold": ["treasure-vault-background-v2.jpg", "treasure-chest-gold-v1.png"],
  rest: ["rest-chamber-background-v1.jpg", "rest-camp-v2.png"],
  trap: ["rest-chamber-background-v1.jpg", "challenge-trap-v1.png"],
  enigma: ["rest-chamber-background-v1.jpg", "challenge-enigma-v1.png"],
  ambush: ["rest-chamber-background-v1.jpg"],
  ritual: ["rest-chamber-background-v1.jpg", "challenge-ritual-v1.png"],
  obstacle: ["rest-chamber-background-v1.jpg", "challenge-obstacle-v1.png"],
  negotiation: ["rest-chamber-background-v1.jpg", "challenge-negotiation-v2.png"],
};

const heroSheets = [];
const noviceSprites = ["female", "male"].flatMap((gender) => (
  Array.from({ length: 10 }, (_, index) => join(
    gender,
    `novice-${gender}-${String(index + 1).padStart(2, "0")}-v1.png`,
  ))
));
const noviceCombatSprites = ["female", "male"].flatMap((gender) => (
  Array.from({ length: 10 }, (_, index) => join(
    gender,
    `novice-${gender}-${String(index + 1).padStart(2, "0")}-combat-idle-v1.png`,
  ))
));
const warriorCombatSprites = ["female", "male"].flatMap((gender) => (
  Array.from({ length: 10 }, (_, index) => join(
    gender,
    `warrior-${gender}-${String(index + 1).padStart(2, "0")}-combat-idle-v1.png`,
  ))
));
const warriorCombatFrameWidths = {
  female: [838, 776, 556, 666, 457, 739, 464, 495, 494, 776],
  male: [654, 626, 750, 832, 483, 900, 579, 992, 433, 555],
};
const rogueCombatSprites = ["female", "male"].flatMap((gender) => (
  Array.from({ length: 10 }, (_, index) => join(
    gender,
    `rogue-${gender}-${String(index + 1).padStart(2, "0")}-combat-idle-v1.png`,
  ))
));
const rogueCombatFrameWidths = {
  female: [526, 426, 444, 512, 454, 400, 712, 430, 464, 504],
  male: [408, 484, 480, 434, 472, 454, 1042, 572, 366, 436],
};
const archerCombatSprites = ["female", "male"].flatMap((gender) => (
  Array.from({ length: 10 }, (_, index) => join(
    gender,
    `archer-${gender}-${String(index + 1).padStart(2, "0")}-combat-idle-v1.png`,
  ))
));
const archerCombatFrameWidths = {
  female: [552, 490, 484, 472, 396, 414, 452, 438, 392, 400],
  male: [612, 414, 486, 404, 538, 500, 528, 766, 426, 524],
};
const mageCombatSprites = ["female", "male"].flatMap((gender) => (
  Array.from({ length: 10 }, (_, index) => join(
    gender,
    `mage-${gender}-${String(index + 1).padStart(2, "0")}-combat-idle-v1.png`,
  ))
));
const acolyteCombatSprites = ["female", "male"].flatMap((gender) => (
  Array.from({ length: 10 }, (_, index) => join(
    gender,
    `acolyte-${gender}-${String(index + 1).padStart(2, "0")}-combat-idle-v1.png`,
  ))
));
const aedeCombatSprites = ["female", "male"].flatMap((gender) => (
  Array.from({ length: 10 }, (_, index) => join(
    gender,
    `aede-${gender}-${String(index + 1).padStart(2, "0")}-combat-idle-v1.png`,
  ))
));
const druidCombatSprites = ["female", "male"].flatMap((gender) => (
  Array.from({ length: 10 }, (_, index) => join(
    gender,
    `druid-${gender}-${String(index + 1).padStart(2, "0")}-combat-idle-v${gender === "male" && index === 2 ? 2 : 1}.png`,
  ))
));
const warriorSprites = ["female", "male"].flatMap((gender) => (
  Array.from({ length: 10 }, (_, index) => join(
    gender,
    `warrior-${gender}-${String(index + 1).padStart(2, "0")}-v1.png`,
  ))
));
const rogueSprites = ["female", "male"].flatMap((gender) => (
  Array.from({ length: 10 }, (_, index) => join(
    gender,
    `rogue-${gender}-${String(index + 1).padStart(2, "0")}-v1.png`,
  ))
));
const archerSprites = ["female", "male"].flatMap((gender) => (
  Array.from({ length: 10 }, (_, index) => join(
    gender,
    `archer-${gender}-${String(index + 1).padStart(2, "0")}-v1.png`,
  ))
));
const mageSprites = ["female", "male"].flatMap((gender) => (
  Array.from({ length: 10 }, (_, index) => join(
    gender,
    `mage-${gender}-${String(index + 1).padStart(2, "0")}-v1.png`,
  ))
));
const acolyteSprites = ["female", "male"].flatMap((gender) => (
  Array.from({ length: 10 }, (_, index) => join(
    gender,
    `acolyte-${gender}-${String(index + 1).padStart(2, "0")}-v1.png`,
  ))
));
const aedeSprites = ["female", "male"].flatMap((gender) => (
  Array.from({ length: 10 }, (_, index) => join(
    gender,
    `aede-${gender}-${String(index + 1).padStart(2, "0")}-v1.png`,
  ))
));
const druidSprites = ["female", "male"].flatMap((gender) => (
  Array.from({ length: 10 }, (_, index) => join(
    gender,
    `druid-${gender}-${String(index + 1).padStart(2, "0")}-v1.png`,
  ))
));
const artificerSprites = ["female", "male"].flatMap((gender) => (
  Array.from({ length: 10 }, (_, index) => join(
    gender,
    `artificer-${gender}-${String(index + 1).padStart(2, "0")}-v1.png`,
  ))
));
const pugilistSprites = ["female", "male"].flatMap((gender) => (
  Array.from({ length: 10 }, (_, index) => join(
    gender,
    `pugilist-${gender}-${String(index + 1).padStart(2, "0")}-v1.png`,
  ))
));

function readPngInfo(buffer) {
  assert.deepEqual(
    [...buffer.subarray(0, 8)],
    [137, 80, 78, 71, 13, 10, 26, 10],
    "PNG signature missing",
  );
  const width = buffer.readUInt32BE(16);
  const height = buffer.readUInt32BE(20);
  const bitDepth = buffer[24];
  const colorType = buffer[25];
  assert.equal(bitDepth, 8, "Only 8-bit pilot PNG assets are supported");
  assert([2, 6].includes(colorType), "PNG assets must use RGB or RGBA pixels");
  if (colorType === 2) return { width, height, alpha: false };

  const idatChunks = [];
  let offset = 8;
  while (offset + 12 <= buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.subarray(offset + 4, offset + 8).toString("ascii");
    if (type === "IDAT") idatChunks.push(buffer.subarray(offset + 8, offset + 8 + length));
    offset += length + 12;
    if (type === "IEND") break;
  }
  assert(idatChunks.length > 0, "PNG image data missing");

  const bytesPerPixel = 4;
  const rowLength = width * bytesPerPixel;
  const filtered = inflateSync(Buffer.concat(idatChunks));
  assert.equal(filtered.length, height * (rowLength + 1), "PNG scanline size mismatch");
  let previous = Buffer.alloc(rowLength);
  let hasTransparentPixel = false;
  let transparentPixelCount = 0;
  const cornerAlphas = [];
  const visibleBounds = { minX: width, minY: height, maxX: -1, maxY: -1 };
  for (let y = 0; y < height; y += 1) {
    const filter = filtered[y * (rowLength + 1)];
    const source = filtered.subarray(y * (rowLength + 1) + 1, (y + 1) * (rowLength + 1));
    const row = Buffer.allocUnsafe(rowLength);
    for (let x = 0; x < rowLength; x += 1) {
      const left = x >= bytesPerPixel ? row[x - bytesPerPixel] : 0;
      const above = previous[x];
      const upperLeft = x >= bytesPerPixel ? previous[x - bytesPerPixel] : 0;
      let predictor = 0;
      if (filter === 1) predictor = left;
      else if (filter === 2) predictor = above;
      else if (filter === 3) predictor = Math.floor((left + above) / 2);
      else if (filter === 4) {
        const estimate = left + above - upperLeft;
        const leftDistance = Math.abs(estimate - left);
        const aboveDistance = Math.abs(estimate - above);
        const upperLeftDistance = Math.abs(estimate - upperLeft);
        predictor = leftDistance <= aboveDistance && leftDistance <= upperLeftDistance
          ? left
          : aboveDistance <= upperLeftDistance ? above : upperLeft;
      } else assert.equal(filter, 0, `Unsupported PNG filter ${filter}`);
      row[x] = (source[x] + predictor) & 0xff;
    }
    for (let alphaIndex = 3; alphaIndex < rowLength; alphaIndex += bytesPerPixel) {
      const alpha = row[alphaIndex];
      if (alpha < 255) hasTransparentPixel = true;
      if (alpha === 0) transparentPixelCount += 1;
      if (alpha > 2) {
        const pixelX = (alphaIndex - 3) / bytesPerPixel;
        visibleBounds.minX = Math.min(visibleBounds.minX, pixelX);
        visibleBounds.minY = Math.min(visibleBounds.minY, y);
        visibleBounds.maxX = Math.max(visibleBounds.maxX, pixelX);
        visibleBounds.maxY = Math.max(visibleBounds.maxY, y);
      }
    }
    if (y === 0 || y === height - 1) cornerAlphas.push(row[3], row[rowLength - 1]);
    previous = row;
  }
  return {
    width,
    height,
    alpha: hasTransparentPixel,
    transparentPixelCount,
    cornerAlphas,
    visibleBounds: visibleBounds.maxX >= 0 ? visibleBounds : null,
  };
}

function readJpegInfo(buffer) {
  assert.equal(buffer[0], 0xff, "JPEG signature missing");
  assert.equal(buffer[1], 0xd8, "JPEG signature missing");
  const startOfFrameMarkers = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf]);
  let offset = 2;
  while (offset + 8 < buffer.length) {
    if (buffer[offset] !== 0xff) {
      offset += 1;
      continue;
    }
    const marker = buffer[offset + 1];
    if (startOfFrameMarkers.has(marker)) {
      return { width: buffer.readUInt16BE(offset + 7), height: buffer.readUInt16BE(offset + 5), alpha: false };
    }
    if (marker === 0xd8 || marker === 0xd9 || (marker >= 0xd0 && marker <= 0xd7)) {
      offset += 2;
      continue;
    }
    const segmentLength = buffer.readUInt16BE(offset + 2);
    assert(segmentLength >= 2, "JPEG segment length invalid");
    offset += segmentLength + 2;
  }
  throw new Error("JPEG dimensions not found");
}

function readImageInfo(path) {
  const buffer = readFileSync(path);
  return path.endsWith(".png") ? readPngInfo(buffer) : readJpegInfo(buffer);
}

const measuredPacks = UNDERCITY_ZONE_VISUAL_PACKS.map((pack) => {
  const zone = UNDERCITY_ZONES.find((candidate) => candidate.id === pack.zoneId);
  assert(zone, `Canonical ${pack.zoneId} zone missing`);
  const blueprints = [...zone.encounters, zone.elite, zone.boss];
  const expectedMembers = blueprints
    .flatMap((blueprint) => blueprint.members.map((member) => `${blueprint.id}:${member.key}`))
    .sort();
  const catalogMembers = pack.enemies
    .map((visual) => `${visual.blueprintId}:${visual.memberKey}`)
    .sort();
  assert.deepEqual(
    catalogMembers,
    expectedMembers,
    `${pack.zoneId} visual catalog must cover every canonical blueprint member exactly once`,
  );
  assert.equal(
    new Set(catalogMembers).size,
    catalogMembers.length,
    `${pack.zoneId} visual catalog contains duplicate blueprint members`,
  );

  const enemyAssetsByFile = new Map();
  for (const visual of [...pack.enemies, ...pack.variants]) {
    if (!enemyAssetsByFile.has(visual.file)) enemyAssetsByFile.set(visual.file, visual);
  }
  const assetManifest = [
    { ...pack.background, width: 1536, height: 643, alpha: false },
    ...[...enemyAssetsByFile.values()].map((visual) => ({
      ...visual,
      width: 384,
      height: 384,
      alpha: true,
    })),
  ];
  const directory = join(undercityDirectory, pack.directory);
  const actualFiles = readdirSync(directory).sort();
  assert.deepEqual(
    actualFiles,
    assetManifest.map((entry) => entry.file).sort(),
    `${pack.zoneId} kit manifest differs from files`,
  );
  const assets = assetManifest.map((entry) => {
    const path = join(directory, entry.file);
    const dimensions = readImageInfo(path);
    assert.deepEqual(
      { width: dimensions.width, height: dimensions.height, alpha: dimensions.alpha },
      { width: entry.width, height: entry.height, alpha: entry.alpha },
      `${pack.zoneId}/${entry.file} format mismatch`,
    );
    if (entry.alpha) {
      assert(
        dimensions.transparentPixelCount >= dimensions.width * dimensions.height * 0.1,
        `${pack.zoneId}/${entry.file} must contain a substantial transparent background`,
      );
      assert(
        Math.max(...dimensions.cornerAlphas) <= 2,
        `${pack.zoneId}/${entry.file} must not contain an opaque or semi-opaque baked background`,
      );
    }
    return { ...entry, bytes: statSync(path).size };
  });
  const assetsByFile = new Map(assets.map((entry) => [entry.file, entry]));
  const backgroundBytes = assetsByFile.get(pack.background.file)?.bytes ?? 0;
  const sceneGroups = blueprints.map((blueprint) => {
    const baseVisuals = pack.enemies.filter((visual) => visual.blueprintId === blueprint.id);
    const files = [...new Set(baseVisuals
      .filter((visual) => visual.blueprintId === blueprint.id)
      .map((visual) => visual.file))];
    const bytes = backgroundBytes + files.reduce(
      (total, file) => total + (assetsByFile.get(file)?.bytes ?? 0),
      0,
    );
    assert(bytes <= sceneBudgetBytes, `${blueprint.id} scene exceeds ${sceneBudgetBytes} bytes`);
    const variants = pack.variants
      .filter((variant) => variant.blueprintId === blueprint.id)
      .map((variant) => {
        const variantFiles = [...new Set([
          ...baseVisuals
            .filter((visual) => visual.memberKey !== variant.memberKey)
            .map((visual) => visual.file),
          variant.file,
        ])];
        const variantBytes = backgroundBytes + variantFiles.reduce(
          (total, file) => total + (assetsByFile.get(file)?.bytes ?? 0),
          0,
        );
        assert(
          variantBytes <= sceneBudgetBytes,
          `${blueprint.id}:${variant.variantKey} scene exceeds ${sceneBudgetBytes} bytes`,
        );
        return { variantKey: variant.variantKey, files: variantFiles, bytes: variantBytes };
      });
    return { blueprintId: blueprint.id, members: blueprint.members.length, files, bytes, variants };
  });
  return {
    zoneId: pack.zoneId,
    blueprints: blueprints.length,
    members: expectedMembers.length,
    uniqueAssets: assets.length,
    kitBytes: assets.reduce((total, entry) => total + entry.bytes, 0),
    assets,
    sceneGroups,
  };
});

const actualEncounterFiles = readdirSync(encounterDirectory).sort();
assert.deepEqual(actualEncounterFiles, encounterManifest.map((entry) => entry.file).sort(), "Encounter asset manifest differs from files");
const measuredEncounters = encounterManifest.map((entry) => {
  const path = join(encounterDirectory, entry.file);
  const dimensions = readImageInfo(path);
  assert.deepEqual(
    { width: dimensions.width, height: dimensions.height, alpha: dimensions.alpha },
    { width: entry.width, height: entry.height, alpha: entry.alpha },
    `${entry.file} format mismatch`,
  );
  if (entry.alpha) {
    assert(
      dimensions.transparentPixelCount >= dimensions.width * dimensions.height * 0.1,
      `${entry.file} must contain a substantial transparent background`,
    );
    assert(
      Math.max(...dimensions.cornerAlphas) <= 2,
      `${entry.file} must not contain an opaque or semi-opaque baked background`,
    );
  }
  return { ...entry, bytes: statSync(path).size };
});
const encounterBytes = measuredEncounters.reduce((total, entry) => total + entry.bytes, 0);
const encounterAssetsByFile = new Map(measuredEncounters.map((entry) => [entry.file, entry]));
const measuredEncounterScenes = Object.entries(encounterScenes).map(([kind, files]) => {
  const bytes = files.reduce((total, file) => total + (encounterAssetsByFile.get(file)?.bytes ?? 0), 0);
  assert.equal(files.every((file) => encounterAssetsByFile.has(file)), true, `${kind} scene references a missing asset`);
  assert(bytes <= sceneBudgetBytes, `${kind} encounter scene exceeds ${sceneBudgetBytes} bytes`);
  return { kind, files, bytes };
});

const heroImageDirectory = join(projectRoot, "src", "assets", "images");
for (const relativePath of heroSheets) {
  const dimensions = readImageInfo(join(heroImageDirectory, relativePath));
  assert.deepEqual(
    { width: dimensions.width, height: dimensions.height },
    { width: 1254, height: 1254 },
    `${relativePath} must remain a 5x4 canonical sheet`,
  );
}

const noviceImageDirectory = join(
  projectRoot,
  "assets",
  "design",
  "hero-sprites",
  "cdi-136",
  "normalized-alpha-v1",
);
const measuredNoviceSprites = new Map(noviceSprites.map((relativePath) => {
  const dimensions = readImageInfo(join(noviceImageDirectory, relativePath));
  assert.deepEqual(
    { width: dimensions.width, height: dimensions.height, alpha: dimensions.alpha },
    { width: 341, height: 692, alpha: true },
    `${relativePath} must remain a normalized CDI-136 alpha sprite`,
  );
  assert(
    Math.max(...dimensions.cornerAlphas) <= 2,
    `${relativePath} must not contain an opaque or semi-opaque baked background`,
  );
  assert(dimensions.visibleBounds, `${relativePath} must contain visible pixels`);
  return [relativePath, dimensions];
}));

const warriorImageDirectory = join(
  projectRoot,
  "assets",
  "design",
  "hero-sprites",
  "cdi-137",
  "normalized-alpha-v1",
);
const measuredWarriorSprites = warriorSprites.map((relativePath) => {
  const path = join(warriorImageDirectory, relativePath);
  const dimensions = readImageInfo(path);
  assert.deepEqual(
    { width: dimensions.width, height: dimensions.height, alpha: dimensions.alpha },
    { width: 341, height: 692, alpha: true },
    `${relativePath} must remain a normalized CDI-137 alpha sprite`,
  );
  assert(
    dimensions.transparentPixelCount >= dimensions.width * dimensions.height * 0.1,
    `${relativePath} must contain a substantial transparent background`,
  );
  assert(
    Math.max(...dimensions.cornerAlphas) <= 2,
    `${relativePath} must not contain an opaque or semi-opaque baked background`,
  );
  assert(dimensions.visibleBounds, `${relativePath} must contain visible pixels`);

  const noviceRelativePath = relativePath.replace("warrior-", "novice-");
  const noviceDimensions = measuredNoviceSprites.get(noviceRelativePath);
  assert(noviceDimensions?.visibleBounds, `Missing CDI-136 reference ${noviceRelativePath}`);
  const visibleHeight = dimensions.visibleBounds.maxY - dimensions.visibleBounds.minY + 1;
  const noviceVisibleHeight = noviceDimensions.visibleBounds.maxY - noviceDimensions.visibleBounds.minY + 1;
  assert(
    Math.abs(visibleHeight - noviceVisibleHeight) <= 1,
    `${relativePath} must keep the visible height of ${noviceRelativePath}`,
  );
  assert.equal(
    dimensions.visibleBounds.maxY,
    noviceDimensions.visibleBounds.maxY,
    `${relativePath} feet baseline must match ${noviceRelativePath}`,
  );
  const centerX = (dimensions.visibleBounds.minX + dimensions.visibleBounds.maxX) / 2;
  assert(
    Math.abs(centerX - (dimensions.width - 1) / 2) <= 1.5,
    `${relativePath} visible pivot must remain centered`,
  );
  return { file: relativePath, bytes: statSync(path).size };
});
const warriorTotalBytes = measuredWarriorSprites.reduce((total, entry) => total + entry.bytes, 0);
const warriorSceneBytes = measuredWarriorSprites
  .map((entry) => entry.bytes)
  .sort((left, right) => right - left)
  .slice(0, combatHeroLimit)
  .reduce((total, bytes) => total + bytes, 0);
const warriorDecodedBytesPerSprite = 341 * 692 * 4;
const warriorDecodedSceneBytes = warriorDecodedBytesPerSprite * combatHeroLimit;
assert(
  warriorSceneBytes <= sceneBudgetBytes,
  `Four-hero CDI-137 Warrior scene exceeds ${sceneBudgetBytes} bytes`,
);

const rogueImageDirectory = join(
  projectRoot,
  "assets",
  "design",
  "hero-sprites",
  "cdi-138",
  "normalized-alpha-v1",
);
const measuredRogueSprites = rogueSprites.map((relativePath) => {
  const path = join(rogueImageDirectory, relativePath);
  const dimensions = readImageInfo(path);
  assert.deepEqual(
    { width: dimensions.width, height: dimensions.height, alpha: dimensions.alpha },
    { width: 341, height: 692, alpha: true },
    `${relativePath} must remain a normalized CDI-138 alpha sprite`,
  );
  assert(
    dimensions.transparentPixelCount >= dimensions.width * dimensions.height * 0.1,
    `${relativePath} must contain a substantial transparent background`,
  );
  assert(
    Math.max(...dimensions.cornerAlphas) <= 2,
    `${relativePath} must not contain an opaque or semi-opaque baked background`,
  );
  assert(dimensions.visibleBounds, `${relativePath} must contain visible pixels`);

  const noviceRelativePath = relativePath.replace("rogue-", "novice-");
  const noviceDimensions = measuredNoviceSprites.get(noviceRelativePath);
  assert(noviceDimensions?.visibleBounds, `Missing CDI-136 reference ${noviceRelativePath}`);
  const visibleHeight = dimensions.visibleBounds.maxY - dimensions.visibleBounds.minY + 1;
  const noviceVisibleHeight = noviceDimensions.visibleBounds.maxY - noviceDimensions.visibleBounds.minY + 1;
  assert(
    Math.abs(visibleHeight - noviceVisibleHeight) <= 1,
    `${relativePath} must keep the visible height of ${noviceRelativePath}`,
  );
  assert.equal(
    dimensions.visibleBounds.maxY,
    noviceDimensions.visibleBounds.maxY,
    `${relativePath} feet baseline must match ${noviceRelativePath}`,
  );
  const centerX = (dimensions.visibleBounds.minX + dimensions.visibleBounds.maxX) / 2;
  assert(
    Math.abs(centerX - (dimensions.width - 1) / 2) <= 1.5,
    `${relativePath} visible pivot must remain centered`,
  );
  return { file: relativePath, bytes: statSync(path).size };
});
const rogueTotalBytes = measuredRogueSprites.reduce((total, entry) => total + entry.bytes, 0);
const rogueSceneBytes = measuredRogueSprites
  .map((entry) => entry.bytes)
  .sort((left, right) => right - left)
  .slice(0, combatHeroLimit)
  .reduce((total, bytes) => total + bytes, 0);
const rogueDecodedBytesPerSprite = 341 * 692 * 4;
const rogueDecodedSceneBytes = rogueDecodedBytesPerSprite * combatHeroLimit;
assert(
  rogueSceneBytes <= sceneBudgetBytes,
  `Four-hero CDI-138 Rogue scene exceeds ${sceneBudgetBytes} bytes`,
);

const archerImageDirectory = join(
  projectRoot,
  "assets",
  "design",
  "hero-sprites",
  "cdi-139",
  "normalized-alpha-v1",
);
const measuredArcherSprites = archerSprites.map((relativePath) => {
  const path = join(archerImageDirectory, relativePath);
  const dimensions = readImageInfo(path);
  assert.deepEqual(
    { width: dimensions.width, height: dimensions.height, alpha: dimensions.alpha },
    { width: 341, height: 692, alpha: true },
    `${relativePath} must remain a normalized CDI-139 alpha sprite`,
  );
  assert(
    dimensions.transparentPixelCount >= dimensions.width * dimensions.height * 0.1,
    `${relativePath} must contain a substantial transparent background`,
  );
  assert(
    Math.max(...dimensions.cornerAlphas) <= 2,
    `${relativePath} must not contain an opaque or semi-opaque baked background`,
  );
  assert(dimensions.visibleBounds, `${relativePath} must contain visible pixels`);

  const noviceRelativePath = relativePath.replace("archer-", "novice-");
  const noviceDimensions = measuredNoviceSprites.get(noviceRelativePath);
  assert(noviceDimensions?.visibleBounds, `Missing CDI-136 reference ${noviceRelativePath}`);
  const visibleHeight = dimensions.visibleBounds.maxY - dimensions.visibleBounds.minY + 1;
  const noviceVisibleHeight = noviceDimensions.visibleBounds.maxY - noviceDimensions.visibleBounds.minY + 1;
  assert(
    Math.abs(visibleHeight - noviceVisibleHeight) <= 1,
    `${relativePath} must keep the visible height of ${noviceRelativePath}`,
  );
  assert.equal(
    dimensions.visibleBounds.maxY,
    noviceDimensions.visibleBounds.maxY,
    `${relativePath} feet baseline must match ${noviceRelativePath}`,
  );
  const centerX = (dimensions.visibleBounds.minX + dimensions.visibleBounds.maxX) / 2;
  assert(
    Math.abs(centerX - (dimensions.width - 1) / 2) <= 1.5,
    `${relativePath} visible pivot must remain centered`,
  );
  return { file: relativePath, bytes: statSync(path).size };
});
const archerTotalBytes = measuredArcherSprites.reduce((total, entry) => total + entry.bytes, 0);
const archerSceneBytes = measuredArcherSprites
  .map((entry) => entry.bytes)
  .sort((left, right) => right - left)
  .slice(0, combatHeroLimit)
  .reduce((total, bytes) => total + bytes, 0);
const archerDecodedBytesPerSprite = 341 * 692 * 4;
const archerDecodedSceneBytes = archerDecodedBytesPerSprite * combatHeroLimit;
assert(
  archerSceneBytes <= sceneBudgetBytes,
  `Four-hero CDI-139 Archer scene exceeds ${sceneBudgetBytes} bytes`,
);

const mageImageDirectory = join(
  projectRoot,
  "assets",
  "design",
  "hero-sprites",
  "cdi-140",
  "normalized-alpha-v1",
);
const measuredMageSprites = mageSprites.map((relativePath) => {
  const path = join(mageImageDirectory, relativePath);
  const dimensions = readImageInfo(path);
  assert.deepEqual(
    { width: dimensions.width, height: dimensions.height, alpha: dimensions.alpha },
    { width: 341, height: 692, alpha: true },
    `${relativePath} must remain a normalized CDI-140 alpha sprite`,
  );
  assert(
    dimensions.transparentPixelCount >= dimensions.width * dimensions.height * 0.1,
    `${relativePath} must contain a substantial transparent background`,
  );
  assert(
    Math.max(...dimensions.cornerAlphas) <= 2,
    `${relativePath} must not contain an opaque or semi-opaque baked background`,
  );
  assert(dimensions.visibleBounds, `${relativePath} must contain visible pixels`);

  const noviceRelativePath = relativePath.replace("mage-", "novice-");
  const noviceDimensions = measuredNoviceSprites.get(noviceRelativePath);
  assert(noviceDimensions?.visibleBounds, `Missing CDI-136 reference ${noviceRelativePath}`);
  const visibleHeight = dimensions.visibleBounds.maxY - dimensions.visibleBounds.minY + 1;
  const noviceVisibleHeight = noviceDimensions.visibleBounds.maxY - noviceDimensions.visibleBounds.minY + 1;
  assert(
    Math.abs(visibleHeight - noviceVisibleHeight) <= 1,
    `${relativePath} must keep the visible height of ${noviceRelativePath}`,
  );
  assert.equal(
    dimensions.visibleBounds.maxY,
    noviceDimensions.visibleBounds.maxY,
    `${relativePath} feet baseline must match ${noviceRelativePath}`,
  );
  const centerX = (dimensions.visibleBounds.minX + dimensions.visibleBounds.maxX) / 2;
  assert(
    Math.abs(centerX - (dimensions.width - 1) / 2) <= 1.5,
    `${relativePath} visible pivot must remain centered`,
  );
  return { file: relativePath, bytes: statSync(path).size };
});
const mageTotalBytes = measuredMageSprites.reduce((total, entry) => total + entry.bytes, 0);
const mageSceneBytes = measuredMageSprites
  .map((entry) => entry.bytes)
  .sort((left, right) => right - left)
  .slice(0, combatHeroLimit)
  .reduce((total, bytes) => total + bytes, 0);
const mageDecodedBytesPerSprite = 341 * 692 * 4;
const mageDecodedSceneBytes = mageDecodedBytesPerSprite * combatHeroLimit;
assert(
  mageSceneBytes <= sceneBudgetBytes,
  `Four-hero CDI-140 Mage scene exceeds ${sceneBudgetBytes} bytes`,
);

const acolyteImageDirectory = join(
  projectRoot,
  "assets",
  "design",
  "hero-sprites",
  "cdi-141",
  "normalized-alpha-v1",
);
const measuredAcolyteSprites = acolyteSprites.map((relativePath) => {
  const path = join(acolyteImageDirectory, relativePath);
  const dimensions = readImageInfo(path);
  assert.deepEqual(
    { width: dimensions.width, height: dimensions.height, alpha: dimensions.alpha },
    { width: 341, height: 692, alpha: true },
    `${relativePath} must remain a normalized CDI-141 alpha sprite`,
  );
  assert(
    dimensions.transparentPixelCount >= dimensions.width * dimensions.height * 0.1,
    `${relativePath} must contain a substantial transparent background`,
  );
  assert(
    Math.max(...dimensions.cornerAlphas) <= 2,
    `${relativePath} must not contain an opaque or semi-opaque baked background`,
  );
  assert(dimensions.visibleBounds, `${relativePath} must contain visible pixels`);

  const noviceRelativePath = relativePath.replace("acolyte-", "novice-");
  const noviceDimensions = measuredNoviceSprites.get(noviceRelativePath);
  assert(noviceDimensions?.visibleBounds, `Missing CDI-136 reference ${noviceRelativePath}`);
  const visibleHeight = dimensions.visibleBounds.maxY - dimensions.visibleBounds.minY + 1;
  const noviceVisibleHeight = noviceDimensions.visibleBounds.maxY - noviceDimensions.visibleBounds.minY + 1;
  assert(
    Math.abs(visibleHeight - noviceVisibleHeight) <= 1,
    `${relativePath} must keep the visible height of ${noviceRelativePath}`,
  );
  assert.equal(
    dimensions.visibleBounds.maxY,
    noviceDimensions.visibleBounds.maxY,
    `${relativePath} feet baseline must match ${noviceRelativePath}`,
  );
  const centerX = (dimensions.visibleBounds.minX + dimensions.visibleBounds.maxX) / 2;
  assert(
    Math.abs(centerX - (dimensions.width - 1) / 2) <= 1.5,
    `${relativePath} visible pivot must remain centered`,
  );
  return { file: relativePath, bytes: statSync(path).size };
});
const acolyteTotalBytes = measuredAcolyteSprites.reduce((total, entry) => total + entry.bytes, 0);
const acolyteSceneBytes = measuredAcolyteSprites
  .map((entry) => entry.bytes)
  .sort((left, right) => right - left)
  .slice(0, combatHeroLimit)
  .reduce((total, bytes) => total + bytes, 0);
const acolyteDecodedBytesPerSprite = 341 * 692 * 4;
const acolyteDecodedSceneBytes = acolyteDecodedBytesPerSprite * combatHeroLimit;
assert(
  acolyteSceneBytes <= sceneBudgetBytes,
  `Four-hero CDI-141 Acolyte scene exceeds ${sceneBudgetBytes} bytes`,
);

const aedeImageDirectory = join(
  projectRoot,
  "assets",
  "design",
  "hero-sprites",
  "cdi-142",
  "normalized-alpha-v1",
);
const measuredAedeSprites = aedeSprites.map((relativePath) => {
  const path = join(aedeImageDirectory, relativePath);
  const dimensions = readImageInfo(path);
  assert.deepEqual(
    { width: dimensions.width, height: dimensions.height, alpha: dimensions.alpha },
    { width: 341, height: 692, alpha: true },
    `${relativePath} must remain a normalized CDI-142 alpha sprite`,
  );
  assert(
    dimensions.transparentPixelCount >= dimensions.width * dimensions.height * 0.1,
    `${relativePath} must contain a substantial transparent background`,
  );
  assert(
    Math.max(...dimensions.cornerAlphas) <= 2,
    `${relativePath} must not contain an opaque or semi-opaque baked background`,
  );
  assert(dimensions.visibleBounds, `${relativePath} must contain visible pixels`);

  const noviceRelativePath = relativePath.replace("aede-", "novice-");
  const noviceDimensions = measuredNoviceSprites.get(noviceRelativePath);
  assert(noviceDimensions?.visibleBounds, `Missing CDI-136 reference ${noviceRelativePath}`);
  const visibleHeight = dimensions.visibleBounds.maxY - dimensions.visibleBounds.minY + 1;
  const noviceVisibleHeight = noviceDimensions.visibleBounds.maxY - noviceDimensions.visibleBounds.minY + 1;
  assert(
    Math.abs(visibleHeight - noviceVisibleHeight) <= 1,
    `${relativePath} must keep the visible height of ${noviceRelativePath}`,
  );
  assert.equal(
    dimensions.visibleBounds.maxY,
    noviceDimensions.visibleBounds.maxY,
    `${relativePath} feet baseline must match ${noviceRelativePath}`,
  );
  const centerX = (dimensions.visibleBounds.minX + dimensions.visibleBounds.maxX) / 2;
  assert(
    Math.abs(centerX - (dimensions.width - 1) / 2) <= 1.5,
    `${relativePath} visible pivot must remain centered`,
  );
  return { file: relativePath, bytes: statSync(path).size };
});
const aedeTotalBytes = measuredAedeSprites.reduce((total, entry) => total + entry.bytes, 0);
const aedeSceneBytes = measuredAedeSprites
  .map((entry) => entry.bytes)
  .sort((left, right) => right - left)
  .slice(0, combatHeroLimit)
  .reduce((total, bytes) => total + bytes, 0);
const aedeDecodedBytesPerSprite = 341 * 692 * 4;
const aedeDecodedSceneBytes = aedeDecodedBytesPerSprite * combatHeroLimit;
assert(
  aedeSceneBytes <= sceneBudgetBytes,
  `Four-hero CDI-142 Aede scene exceeds ${sceneBudgetBytes} bytes`,
);

const druidImageDirectory = join(
  projectRoot,
  "assets",
  "design",
  "hero-sprites",
  "cdi-143",
  "normalized-alpha-v1",
);
const measuredDruidSprites = druidSprites.map((relativePath) => {
  const path = join(druidImageDirectory, relativePath);
  const dimensions = readImageInfo(path);
  assert.deepEqual(
    { width: dimensions.width, height: dimensions.height, alpha: dimensions.alpha },
    { width: 341, height: 692, alpha: true },
    `${relativePath} must remain a normalized CDI-143 alpha sprite`,
  );
  assert(
    dimensions.transparentPixelCount >= dimensions.width * dimensions.height * 0.1,
    `${relativePath} must contain a substantial transparent background`,
  );
  assert(
    Math.max(...dimensions.cornerAlphas) <= 2,
    `${relativePath} must not contain an opaque or semi-opaque baked background`,
  );
  assert(dimensions.visibleBounds, `${relativePath} must contain visible pixels`);

  const noviceRelativePath = relativePath.replace("druid-", "novice-");
  const noviceDimensions = measuredNoviceSprites.get(noviceRelativePath);
  assert(noviceDimensions?.visibleBounds, `Missing CDI-136 reference ${noviceRelativePath}`);
  const visibleHeight = dimensions.visibleBounds.maxY - dimensions.visibleBounds.minY + 1;
  const noviceVisibleHeight = noviceDimensions.visibleBounds.maxY - noviceDimensions.visibleBounds.minY + 1;
  assert(
    Math.abs(visibleHeight - noviceVisibleHeight) <= 1,
    `${relativePath} must keep the visible height of ${noviceRelativePath}`,
  );
  assert.equal(
    dimensions.visibleBounds.maxY,
    noviceDimensions.visibleBounds.maxY,
    `${relativePath} feet baseline must match ${noviceRelativePath}`,
  );
  const centerX = (dimensions.visibleBounds.minX + dimensions.visibleBounds.maxX) / 2;
  assert(
    Math.abs(centerX - (dimensions.width - 1) / 2) <= 1.5,
    `${relativePath} visible pivot must remain centered`,
  );
  return { file: relativePath, bytes: statSync(path).size };
});
const druidTotalBytes = measuredDruidSprites.reduce((total, entry) => total + entry.bytes, 0);
const druidSceneBytes = measuredDruidSprites
  .map((entry) => entry.bytes)
  .sort((left, right) => right - left)
  .slice(0, combatHeroLimit)
  .reduce((total, bytes) => total + bytes, 0);
const druidDecodedBytesPerSprite = 341 * 692 * 4;
const druidDecodedSceneBytes = druidDecodedBytesPerSprite * combatHeroLimit;
assert(
  druidSceneBytes <= sceneBudgetBytes,
  `Four-hero CDI-143 Druid scene exceeds ${sceneBudgetBytes} bytes`,
);

const artificerImageDirectory = join(
  projectRoot,
  "assets",
  "design",
  "hero-sprites",
  "cdi-144",
  "normalized-alpha-v1",
);
const measuredArtificerSprites = artificerSprites.map((relativePath) => {
  const path = join(artificerImageDirectory, relativePath);
  const dimensions = readImageInfo(path);
  assert.deepEqual(
    { width: dimensions.width, height: dimensions.height, alpha: dimensions.alpha },
    { width: 341, height: 692, alpha: true },
    `${relativePath} must remain a normalized CDI-144 alpha sprite`,
  );
  assert(
    dimensions.transparentPixelCount >= dimensions.width * dimensions.height * 0.1,
    `${relativePath} must contain a substantial transparent background`,
  );
  assert(
    Math.max(...dimensions.cornerAlphas) <= 2,
    `${relativePath} must not contain an opaque or semi-opaque baked background`,
  );
  assert(dimensions.visibleBounds, `${relativePath} must contain visible pixels`);

  const gender = relativePath.includes("artificer-female-") ? "female" : "male";
  const referenceVariant = relativePath.includes("artificer-female-04-") ? "08" : "06";
  const mageReferencePath = join(gender, `mage-${gender}-${referenceVariant}-v1.png`);
  const mageDimensions = readImageInfo(join(mageImageDirectory, mageReferencePath));
  assert(mageDimensions.visibleBounds, `Missing CDI-140 reference ${mageReferencePath}`);
  const visibleHeight = dimensions.visibleBounds.maxY - dimensions.visibleBounds.minY + 1;
  const mageVisibleHeight = mageDimensions.visibleBounds.maxY - mageDimensions.visibleBounds.minY + 1;
  assert(
    Math.abs(visibleHeight - mageVisibleHeight) <= 1,
    `${relativePath} must keep the visible height of ${mageReferencePath}`,
  );
  assert.equal(
    dimensions.visibleBounds.maxY,
    mageDimensions.visibleBounds.maxY,
    `${relativePath} feet baseline must match ${mageReferencePath}`,
  );
  const centerX = (dimensions.visibleBounds.minX + dimensions.visibleBounds.maxX) / 2;
  assert(
    Math.abs(centerX - (dimensions.width - 1) / 2) <= 1.5,
    `${relativePath} visible pivot must remain centered`,
  );
  return { file: relativePath, bytes: statSync(path).size };
});
const artificerTotalBytes = measuredArtificerSprites.reduce((total, entry) => total + entry.bytes, 0);
const artificerSceneBytes = measuredArtificerSprites
  .map((entry) => entry.bytes)
  .sort((left, right) => right - left)
  .slice(0, combatHeroLimit)
  .reduce((total, bytes) => total + bytes, 0);
const artificerDecodedBytesPerSprite = 341 * 692 * 4;
const artificerDecodedSceneBytes = artificerDecodedBytesPerSprite * combatHeroLimit;
assert(
  artificerSceneBytes <= sceneBudgetBytes,
  `Four-hero CDI-144 Artificer scene exceeds ${sceneBudgetBytes} bytes`,
);

const pugilistImageDirectory = join(
  projectRoot,
  "assets",
  "design",
  "hero-sprites",
  "cdi-145",
  "normalized-alpha-v1",
);
const measuredPugilistSprites = pugilistSprites.map((relativePath) => {
  const path = join(pugilistImageDirectory, relativePath);
  const dimensions = readImageInfo(path);
  assert.deepEqual(
    { width: dimensions.width, height: dimensions.height, alpha: dimensions.alpha },
    { width: 341, height: 692, alpha: true },
    `${relativePath} must remain a normalized CDI-145 alpha sprite`,
  );
  assert(
    dimensions.transparentPixelCount >= dimensions.width * dimensions.height * 0.1,
    `${relativePath} must contain a substantial transparent background`,
  );
  assert(
    Math.max(...dimensions.cornerAlphas) <= 2,
    `${relativePath} must not contain an opaque or semi-opaque baked background`,
  );
  assert(dimensions.visibleBounds, `${relativePath} must contain visible pixels`);

  const gender = relativePath.includes("pugilist-female-") ? "female" : "male";
  const match = relativePath.match(/pugilist-(?:female|male)-(\d{2})-v1\.png$/);
  assert(match, `Invalid CDI-145 Pugilist filename: ${relativePath}`);
  const referenceVariant = gender === "female" && Number(match[1]) >= 8 ? "08" : "06";
  const mageReferencePath = join(gender, `mage-${gender}-${referenceVariant}-v1.png`);
  const mageDimensions = readImageInfo(join(mageImageDirectory, mageReferencePath));
  assert(mageDimensions.visibleBounds, `Missing CDI-140 reference ${mageReferencePath}`);
  const visibleHeight = dimensions.visibleBounds.maxY - dimensions.visibleBounds.minY + 1;
  const mageVisibleHeight = mageDimensions.visibleBounds.maxY - mageDimensions.visibleBounds.minY + 1;
  assert(
    Math.abs(visibleHeight - mageVisibleHeight) <= 1,
    `${relativePath} must keep the visible height of ${mageReferencePath}`,
  );
  assert.equal(
    dimensions.visibleBounds.maxY,
    mageDimensions.visibleBounds.maxY,
    `${relativePath} feet baseline must match ${mageReferencePath}`,
  );
  const centerX = (dimensions.visibleBounds.minX + dimensions.visibleBounds.maxX) / 2;
  assert(
    Math.abs(centerX - (dimensions.width - 1) / 2) <= 1.5,
    `${relativePath} visible pivot must remain centered`,
  );
  return { file: relativePath, bytes: statSync(path).size };
});
const pugilistTotalBytes = measuredPugilistSprites.reduce((total, entry) => total + entry.bytes, 0);
const pugilistSceneBytes = measuredPugilistSprites
  .map((entry) => entry.bytes)
  .sort((left, right) => right - left)
  .slice(0, combatHeroLimit)
  .reduce((total, bytes) => total + bytes, 0);
const pugilistDecodedBytesPerSprite = 341 * 692 * 4;
const pugilistDecodedSceneBytes = pugilistDecodedBytesPerSprite * combatHeroLimit;
assert(
  pugilistSceneBytes <= sceneBudgetBytes,
  `Four-hero CDI-145 Pugilist scene exceeds ${sceneBudgetBytes} bytes`,
);

const noviceCombatImageDirectory = join(
  projectRoot,
  "assets",
  "design",
  "hero-sprites",
  "cdi-148",
  "normalized-alpha-v1",
);
const measuredNoviceCombatSprites = noviceCombatSprites.map((relativePath) => {
  const path = join(noviceCombatImageDirectory, relativePath);
  const dimensions = readImageInfo(path);
  assert.deepEqual(
    { width: dimensions.width, height: dimensions.height, alpha: dimensions.alpha },
    { width: 341, height: 692, alpha: true },
    `${relativePath} must remain a normalized CDI-148 combat-idle alpha sprite`,
  );
  assert(
    Math.max(...dimensions.cornerAlphas) <= 2,
    `${relativePath} must not contain an opaque or semi-opaque baked background`,
  );
  return { file: relativePath, bytes: statSync(path).size };
});
const noviceCombatTotalBytes = measuredNoviceCombatSprites.reduce(
  (total, entry) => total + entry.bytes,
  0,
);
const noviceCombatSceneBytes = measuredNoviceCombatSprites
  .map((entry) => entry.bytes)
  .sort((left, right) => right - left)
  .slice(0, combatHeroLimit)
  .reduce((total, bytes) => total + bytes, 0);
const noviceCombatDecodedBytesPerSprite = 341 * 692 * 4;
const noviceCombatDecodedSceneBytes = noviceCombatDecodedBytesPerSprite * combatHeroLimit;
assert(
  noviceCombatSceneBytes <= sceneBudgetBytes,
  `Four-hero CDI-148 combat-idle scene exceeds ${sceneBudgetBytes} bytes`,
);

const warriorCombatImageDirectory = join(
  projectRoot,
  "assets",
  "design",
  "hero-sprites",
  "cdi-149",
  "normalized-alpha-v1",
);
for (const gender of ["female", "male"]) {
  const expectedFiles = warriorCombatSprites
    .filter((relativePath) => dirname(relativePath) === gender)
    .map((relativePath) => basename(relativePath))
    .sort();
  const actualFiles = readdirSync(join(warriorCombatImageDirectory, gender))
    .filter((file) => file.endsWith(".png"))
    .sort();
  assert.deepEqual(
    actualFiles,
    expectedFiles,
    `CDI-149 ${gender} combat-idle directory must contain exactly the ten expected sprites`,
  );
}
const measuredWarriorCombatSprites = warriorCombatSprites.map((relativePath) => {
  const path = join(warriorCombatImageDirectory, relativePath);
  const dimensions = readImageInfo(path);
  const match = /warrior-(female|male)-(\d{2})-combat-idle-v1\.png$/.exec(relativePath);
  assert(match, `${relativePath} must use the expected CDI-149 filename`);
  const expectedWidth = warriorCombatFrameWidths[match[1]][Number(match[2]) - 1];
  assert.equal(dimensions.height, 920, `${relativePath} must remain 920 px high`);
  assert.equal(
    dimensions.width,
    expectedWidth,
    `${relativePath} width changed and its foot-pivot metadata must be reviewed`,
  );
  assert.equal(dimensions.alpha, true, `${relativePath} must remain an alpha sprite`);
  assert(
    Math.max(...dimensions.cornerAlphas) <= 2,
    `${relativePath} must not contain an opaque or semi-opaque baked background`,
  );
  assert(dimensions.visibleBounds, `${relativePath} must contain visible pixels`);
  assert.equal(
    dimensions.visibleBounds.maxY,
    900,
    `${relativePath} visible alpha bottom must remain at y=900`,
  );
  return {
    file: relativePath,
    bytes: statSync(path).size,
    width: dimensions.width,
    height: dimensions.height,
    decodedBytes: dimensions.width * dimensions.height * 4,
  };
});
const warriorCombatTotalBytes = measuredWarriorCombatSprites.reduce(
  (total, entry) => total + entry.bytes,
  0,
);
const warriorCombatSceneBytes = measuredWarriorCombatSprites
  .map((entry) => entry.bytes)
  .sort((left, right) => right - left)
  .slice(0, combatHeroLimit)
  .reduce((total, bytes) => total + bytes, 0);
const warriorCombatDecodedSceneBytes = measuredWarriorCombatSprites
  .map((entry) => entry.decodedBytes)
  .sort((left, right) => right - left)
  .slice(0, combatHeroLimit)
  .reduce((total, bytes) => total + bytes, 0);
assert(
  warriorCombatSceneBytes <= sceneBudgetBytes,
  `Four-hero CDI-149 combat-idle scene exceeds ${sceneBudgetBytes} bytes`,
);

const rogueCombatImageDirectory = join(
  projectRoot,
  "assets", "design", "hero-sprites", "cdi-150", "normalized-alpha-v1",
);
for (const gender of ["female", "male"]) {
  const expectedFiles = rogueCombatSprites
    .filter((relativePath) => dirname(relativePath) === gender)
    .map((relativePath) => basename(relativePath))
    .sort();
  const actualFiles = readdirSync(join(rogueCombatImageDirectory, gender))
    .filter((file) => file.endsWith(".png"))
    .sort();
  assert.deepEqual(actualFiles, expectedFiles, `CDI-150 ${gender} must contain exactly ten combat sprites`);
}
const measuredRogueCombatSprites = rogueCombatSprites.map((relativePath) => {
  const path = join(rogueCombatImageDirectory, relativePath);
  const dimensions = readImageInfo(path);
  const match = /rogue-(female|male)-(\d{2})-combat-idle-v1\.png$/.exec(relativePath);
  assert(match, `${relativePath} must use the expected CDI-150 filename`);
  assert.equal(dimensions.width, rogueCombatFrameWidths[match[1]][Number(match[2]) - 1]);
  assert.equal(dimensions.height, 920, `${relativePath} must remain 920 px high`);
  assert.equal(dimensions.alpha, true, `${relativePath} must remain an alpha sprite`);
  assert(Math.max(...dimensions.cornerAlphas) <= 2, `${relativePath} must have transparent corners`);
  assert(dimensions.visibleBounds, `${relativePath} must contain visible pixels`);
  assert(Math.abs(dimensions.visibleBounds.maxY - 900) <= 5,
    `${relativePath} visible bottom must stay within five pixels of y=900`);
  return {
    file: relativePath,
    bytes: statSync(path).size,
    width: dimensions.width,
    visibleBottomY: dimensions.visibleBounds.maxY,
    decodedBytes: dimensions.width * dimensions.height * 4,
  };
});
const rogueCombatTotalBytes = measuredRogueCombatSprites.reduce((total, entry) => total + entry.bytes, 0);
const rogueCombatSceneBytes = measuredRogueCombatSprites
  .map((entry) => entry.bytes).sort((left, right) => right - left)
  .slice(0, combatHeroLimit).reduce((total, bytes) => total + bytes, 0);
const rogueCombatDecodedSceneBytes = measuredRogueCombatSprites
  .map((entry) => entry.decodedBytes).sort((left, right) => right - left)
  .slice(0, combatHeroLimit).reduce((total, bytes) => total + bytes, 0);
assert(rogueCombatSceneBytes <= sceneBudgetBytes, `Four-hero CDI-150 scene exceeds ${sceneBudgetBytes} bytes`);

const archerCombatImageDirectory = join(
  projectRoot, "assets", "design", "hero-sprites", "cdi-151", "normalized-alpha-v1",
);
for (const gender of ["female", "male"]) {
  const expectedFiles = archerCombatSprites
    .filter((relativePath) => dirname(relativePath) === gender)
    .map((relativePath) => basename(relativePath)).sort();
  const actualFiles = readdirSync(join(archerCombatImageDirectory, gender))
    .filter((file) => file.endsWith(".png")).sort();
  assert.deepEqual(actualFiles, expectedFiles, `CDI-151 ${gender} must contain exactly ten combat sprites`);
}
const measuredArcherCombatSprites = archerCombatSprites.map((relativePath) => {
  const path = join(archerCombatImageDirectory, relativePath);
  const dimensions = readImageInfo(path);
  const match = /archer-(female|male)-(\d{2})-combat-idle-v1\.png$/.exec(relativePath);
  assert(match, `${relativePath} must use the expected CDI-151 filename`);
  assert.equal(dimensions.width, archerCombatFrameWidths[match[1]][Number(match[2]) - 1]);
  assert.equal(dimensions.height, 920, `${relativePath} must remain 920 px high`);
  assert.equal(dimensions.alpha, true, `${relativePath} must remain an alpha sprite`);
  assert(Math.max(...dimensions.cornerAlphas) <= 2, `${relativePath} must have transparent corners`);
  assert(dimensions.visibleBounds, `${relativePath} must contain visible pixels`);
  assert(Math.abs(dimensions.visibleBounds.maxY - 900) <= 5,
    `${relativePath} visible bottom ${dimensions.visibleBounds.maxY} must stay within five pixels of y=900`);
  return {
    file: relativePath,
    bytes: statSync(path).size,
    width: dimensions.width,
    visibleBottomY: dimensions.visibleBounds.maxY,
    decodedBytes: dimensions.width * dimensions.height * 4,
  };
});
const archerCombatTotalBytes = measuredArcherCombatSprites.reduce((total, entry) => total + entry.bytes, 0);
const archerCombatSceneBytes = measuredArcherCombatSprites
  .map((entry) => entry.bytes).sort((left, right) => right - left)
  .slice(0, combatHeroLimit).reduce((total, bytes) => total + bytes, 0);
const archerCombatDecodedSceneBytes = measuredArcherCombatSprites
  .map((entry) => entry.decodedBytes).sort((left, right) => right - left)
  .slice(0, combatHeroLimit).reduce((total, bytes) => total + bytes, 0);
assert(archerCombatSceneBytes <= sceneBudgetBytes, `Four-hero CDI-151 scene exceeds ${sceneBudgetBytes} bytes`);

const mageCombatRoot = join(projectRoot, "assets", "design", "hero-sprites", "cdi-152");
const mageCombatImageDirectory = join(mageCombatRoot, "normalized-alpha-v1");
const mageCombatRuntimeDirectory = join(mageCombatRoot, "runtime-webp-v1");
for (const gender of ["female", "male"]) {
  const expectedPng = mageCombatSprites
    .filter((relativePath) => dirname(relativePath) === gender)
    .map((relativePath) => basename(relativePath)).sort();
  const actualPng = readdirSync(join(mageCombatImageDirectory, gender))
    .filter((file) => file.endsWith(".png")).sort();
  assert.deepEqual(actualPng, expectedPng, `CDI-152 ${gender} must contain ten normalized sprites`);
  const expectedWebp = expectedPng.map((file) => file.replace(/\.png$/, ".webp"));
  const actualWebp = readdirSync(join(mageCombatRuntimeDirectory, gender))
    .filter((file) => file.endsWith(".webp")).sort();
  assert.deepEqual(actualWebp, expectedWebp, `CDI-152 ${gender} must contain ten runtime sprites`);
}
const measuredMageCombatSprites = mageCombatSprites.map((relativePath) => {
  const pngPath = join(mageCombatImageDirectory, relativePath);
  const dimensions = readImageInfo(pngPath);
  assert.equal(dimensions.height, 920, `${relativePath} must remain 920 px high`);
  assert.equal(dimensions.alpha, true, `${relativePath} must remain an alpha sprite`);
  assert(Math.max(...dimensions.cornerAlphas) <= 2, `${relativePath} must have transparent corners`);
  assert(dimensions.visibleBounds, `${relativePath} must contain visible pixels`);
  assert(Math.abs(dimensions.visibleBounds.maxY - 900) <= 5,
    `${relativePath} visible bottom ${dimensions.visibleBounds.maxY} must stay near y=900`);
  const webpPath = join(mageCombatRuntimeDirectory, relativePath.replace(/\.png$/, ".webp"));
  const webp = readFileSync(webpPath);
  assert.equal(webp.toString("ascii", 0, 4), "RIFF", `${webpPath} must be RIFF`);
  assert.equal(webp.toString("ascii", 8, 12), "WEBP", `${webpPath} must be WebP`);
  assert.equal(webp.toString("ascii", 12, 16), "VP8X", `${webpPath} must expose dimensions and alpha`);
  assert((webp[20] & 0x10) !== 0, `${webpPath} must preserve alpha`);
  assert.equal(1 + webp.readUIntLE(24, 3), dimensions.width);
  assert.equal(1 + webp.readUIntLE(27, 3), dimensions.height);
  return {
    file: relativePath,
    bytes: webp.length,
    width: dimensions.width,
    visibleBottomY: dimensions.visibleBounds.maxY,
    decodedBytes: dimensions.width * dimensions.height * 4,
  };
});
const mageCombatTotalBytes = measuredMageCombatSprites.reduce((total, entry) => total + entry.bytes, 0);
const mageCombatSceneBytes = measuredMageCombatSprites
  .map((entry) => entry.bytes).sort((left, right) => right - left)
  .slice(0, combatHeroLimit).reduce((total, bytes) => total + bytes, 0);
const mageCombatDecodedSceneBytes = measuredMageCombatSprites
  .map((entry) => entry.decodedBytes).sort((left, right) => right - left)
  .slice(0, combatHeroLimit).reduce((total, bytes) => total + bytes, 0);
assert(mageCombatSceneBytes <= sceneBudgetBytes, `Four-hero CDI-152 scene exceeds ${sceneBudgetBytes} bytes`);
const mageManifest = JSON.parse(readFileSync(join(mageCombatRoot, "manifest.json"), "utf8").replace(/^\uFEFF/, ""));
assert.equal(mageManifest.entries.length, 20, "CDI-152 manifest must map twenty identities");
assert.equal(new Set(mageManifest.entries.map((entry) => entry.key)).size, 20);
for (const entry of mageManifest.entries) {
  for (const [pathField, hashField] of [
    ["approvedSource", "sourceSha256"],
    ["alphaSource", "alphaSha256"],
    ["runtime", "runtimeSha256"],
  ]) {
    const file = readFileSync(join(projectRoot, entry[pathField]));
    assert.equal(createHash("sha256").update(file).digest("hex"), entry[hashField],
      `CDI-152 ${entry.key} ${pathField} changed after validation`);
  }
}

const acolyteCombatRoot = join(projectRoot, "assets", "design", "hero-sprites", "cdi-153");
const acolyteCombatImageDirectory = join(acolyteCombatRoot, "normalized-alpha-v1");
const acolyteCombatRuntimeDirectory = join(acolyteCombatRoot, "runtime-webp-v1");
for (const gender of ["female", "male"]) {
  const expectedPng = acolyteCombatSprites
    .filter((relativePath) => dirname(relativePath) === gender)
    .map((relativePath) => basename(relativePath)).sort();
  const actualPng = readdirSync(join(acolyteCombatImageDirectory, gender))
    .filter((file) => file.endsWith(".png")).sort();
  assert.deepEqual(actualPng, expectedPng, `CDI-153 ${gender} must contain ten normalized sprites`);
  const expectedWebp = expectedPng.map((file) => file.replace(/\.png$/, ".webp"));
  const actualWebp = readdirSync(join(acolyteCombatRuntimeDirectory, gender))
    .filter((file) => file.endsWith(".webp")).sort();
  assert.deepEqual(actualWebp, expectedWebp, `CDI-153 ${gender} must contain ten runtime sprites`);
}
const measuredAcolyteCombatSprites = acolyteCombatSprites.map((relativePath) => {
  const pngPath = join(acolyteCombatImageDirectory, relativePath);
  const dimensions = readImageInfo(pngPath);
  assert.equal(dimensions.height, 920, `${relativePath} must remain 920 px high`);
  assert.equal(dimensions.alpha, true, `${relativePath} must remain an alpha sprite`);
  assert(Math.max(...dimensions.cornerAlphas) <= 2, `${relativePath} must have transparent corners`);
  assert(dimensions.visibleBounds, `${relativePath} must contain visible pixels`);
  assert(Math.abs(dimensions.visibleBounds.maxY - 900) <= 5,
    `${relativePath} visible bottom ${dimensions.visibleBounds.maxY} must stay near y=900`);
  const webpPath = join(acolyteCombatRuntimeDirectory, relativePath.replace(/\.png$/, ".webp"));
  const webp = readFileSync(webpPath);
  assert.equal(webp.toString("ascii", 0, 4), "RIFF", `${webpPath} must be RIFF`);
  assert.equal(webp.toString("ascii", 8, 12), "WEBP", `${webpPath} must be WebP`);
  assert.equal(webp.toString("ascii", 12, 16), "VP8X", `${webpPath} must expose dimensions and alpha`);
  assert((webp[20] & 0x10) !== 0, `${webpPath} must preserve alpha`);
  assert.equal(1 + webp.readUIntLE(24, 3), dimensions.width);
  assert.equal(1 + webp.readUIntLE(27, 3), dimensions.height);
  return {
    file: relativePath,
    bytes: webp.length,
    width: dimensions.width,
    visibleBottomY: dimensions.visibleBounds.maxY,
    decodedBytes: dimensions.width * dimensions.height * 4,
  };
});
const acolyteCombatTotalBytes = measuredAcolyteCombatSprites.reduce((total, entry) => total + entry.bytes, 0);
const acolyteCombatSceneBytes = measuredAcolyteCombatSprites
  .map((entry) => entry.bytes).sort((left, right) => right - left)
  .slice(0, combatHeroLimit).reduce((total, bytes) => total + bytes, 0);
const acolyteCombatDecodedSceneBytes = measuredAcolyteCombatSprites
  .map((entry) => entry.decodedBytes).sort((left, right) => right - left)
  .slice(0, combatHeroLimit).reduce((total, bytes) => total + bytes, 0);
assert(acolyteCombatSceneBytes <= sceneBudgetBytes, `Four-hero CDI-153 scene exceeds ${sceneBudgetBytes} bytes`);
const acolyteManifest = JSON.parse(readFileSync(join(acolyteCombatRoot, "manifest.json"), "utf8").replace(/^\uFEFF/, ""));
assert.equal(acolyteManifest.entries.length, 20, "CDI-153 manifest must map twenty identities");
assert.equal(new Set(acolyteManifest.entries.map((entry) => entry.key)).size, 20);
for (const entry of acolyteManifest.entries) {
  const match = /^Acolyte_(Male|Female)_(\d)@combat_idle$/.exec(entry.key);
  assert(match, `CDI-153 invalid identity key ${entry.key}`);
  const gender = match[1].toLowerCase();
  const number = String(Number(match[2]) + 1).padStart(2, "0");
  assert.equal(entry.neutral,
    `assets/design/hero-sprites/cdi-141/normalized-alpha-v1/${gender}/acolyte-${gender}-${number}-v1.png`);
  assert.equal(entry.approvedSource,
    `assets/design/hero-sprites/cdi-153/validated-${gender}-v1/acolyte-${gender}-${number}-combat-idle-v1.png`);
  assert.equal(entry.normalized,
    `assets/design/hero-sprites/cdi-153/normalized-alpha-v1/${gender}/acolyte-${gender}-${number}-combat-idle-v1.png`);
  assert.equal(entry.runtime,
    `assets/design/hero-sprites/cdi-153/runtime-webp-v1/${gender}/acolyte-${gender}-${number}-combat-idle-v1.webp`);
  readFileSync(join(projectRoot, entry.neutral));
  const dimensions = readImageInfo(join(projectRoot, entry.normalized));
  assert.deepEqual(entry.frame, [dimensions.width, dimensions.height]);
  assert.equal(entry.runtimeBytes, statSync(join(projectRoot, entry.runtime)).size);
  for (const [pathField, hashField] of [
    ["approvedSource", "sourceSha256"],
    ["normalized", "normalizedSha256"],
    ["runtime", "runtimeSha256"],
  ]) {
    const file = readFileSync(join(projectRoot, entry[pathField]));
    assert.equal(createHash("sha256").update(file).digest("hex"), entry[hashField],
      `CDI-153 ${entry.key} ${pathField} changed after validation`);
  }
}

const aedeCombatRoot = join(projectRoot, "assets", "design", "hero-sprites", "cdi-154");
const aedeCombatImageDirectory = join(aedeCombatRoot, "normalized-alpha-v1");
const aedeCombatRuntimeDirectory = join(aedeCombatRoot, "runtime-webp-v1");
for (const gender of ["female", "male"]) {
  const expectedPng = aedeCombatSprites
    .filter((relativePath) => dirname(relativePath) === gender)
    .map((relativePath) => basename(relativePath)).sort();
  const actualPng = readdirSync(join(aedeCombatImageDirectory, gender))
    .filter((file) => file.endsWith(".png")).sort();
  assert.deepEqual(actualPng, expectedPng, `CDI-154 ${gender} must contain ten normalized sprites`);
  const expectedWebp = expectedPng.map((file) => file.replace(/\.png$/, ".webp"));
  const actualWebp = readdirSync(join(aedeCombatRuntimeDirectory, gender))
    .filter((file) => file.endsWith(".webp")).sort();
  assert.deepEqual(actualWebp, expectedWebp, `CDI-154 ${gender} must contain ten runtime sprites`);
}
const measuredAedeCombatSprites = aedeCombatSprites.map((relativePath) => {
  const pngPath = join(aedeCombatImageDirectory, relativePath);
  const dimensions = readImageInfo(pngPath);
  assert.equal(dimensions.height, 920, `${relativePath} must remain 920 px high`);
  assert.equal(dimensions.alpha, true, `${relativePath} must remain an alpha sprite`);
  assert(Math.max(...dimensions.cornerAlphas) <= 2, `${relativePath} must have transparent corners`);
  assert(dimensions.visibleBounds, `${relativePath} must contain visible pixels`);
  assert(Math.abs(dimensions.visibleBounds.maxY - 900) <= 5,
    `${relativePath} visible bottom ${dimensions.visibleBounds.maxY} must stay near y=900`);
  const webpPath = join(aedeCombatRuntimeDirectory, relativePath.replace(/\.png$/, ".webp"));
  const webp = readFileSync(webpPath);
  assert.equal(webp.toString("ascii", 0, 4), "RIFF", `${webpPath} must be RIFF`);
  assert.equal(webp.toString("ascii", 8, 12), "WEBP", `${webpPath} must be WebP`);
  assert.equal(webp.toString("ascii", 12, 16), "VP8X", `${webpPath} must expose dimensions and alpha`);
  assert((webp[20] & 0x10) !== 0, `${webpPath} must preserve alpha`);
  assert.equal(1 + webp.readUIntLE(24, 3), dimensions.width);
  assert.equal(1 + webp.readUIntLE(27, 3), dimensions.height);
  assert(webp.length <= 300 * 1024, `${relativePath} exceeds the 300 KiB file budget`);
  return {
    file: relativePath,
    bytes: webp.length,
    width: dimensions.width,
    visibleBottomY: dimensions.visibleBounds.maxY,
    decodedBytes: dimensions.width * dimensions.height * 4,
  };
});
const aedeCombatTotalBytes = measuredAedeCombatSprites.reduce((total, entry) => total + entry.bytes, 0);
const aedeCombatSceneBytes = measuredAedeCombatSprites
  .map((entry) => entry.bytes).sort((left, right) => right - left)
  .slice(0, combatHeroLimit).reduce((total, bytes) => total + bytes, 0);
const aedeCombatDecodedSceneBytes = measuredAedeCombatSprites
  .map((entry) => entry.decodedBytes).sort((left, right) => right - left)
  .slice(0, combatHeroLimit).reduce((total, bytes) => total + bytes, 0);
assert(aedeCombatSceneBytes <= sceneBudgetBytes, `Four-hero CDI-154 scene exceeds ${sceneBudgetBytes} bytes`);
const aedeManifest = JSON.parse(readFileSync(join(aedeCombatRoot, "manifest.json"), "utf8").replace(/^\uFEFF/, ""));
assert.equal(aedeManifest.entries.length, 20, "CDI-154 manifest must map twenty identities");
assert.equal(new Set(aedeManifest.entries.map((entry) => entry.key)).size, 20);
for (const entry of aedeManifest.entries) {
  const match = /^A\u00e8de_(Male|Female)_(\d)@combat_idle$/.exec(entry.key);
  assert(match, `CDI-154 invalid identity key ${entry.key}`);
  const gender = match[1].toLowerCase();
  const number = String(Number(match[2]) + 1).padStart(2, "0");
  assert.equal(entry.neutral,
    `assets/design/hero-sprites/cdi-142/normalized-alpha-v1/${gender}/aede-${gender}-${number}-v1.png`);
  assert.equal(entry.approvedSource,
    `assets/design/hero-sprites/cdi-154/validated-${gender}-v1/aede-${gender}-${number}-combat-idle-v1.png`);
  assert.equal(entry.normalized,
    `assets/design/hero-sprites/cdi-154/normalized-alpha-v1/${gender}/aede-${gender}-${number}-combat-idle-v1.png`);
  assert.equal(entry.runtime,
    `assets/design/hero-sprites/cdi-154/runtime-webp-v1/${gender}/aede-${gender}-${number}-combat-idle-v1.webp`);
  readFileSync(join(projectRoot, entry.neutral));
  const dimensions = readImageInfo(join(projectRoot, entry.normalized));
  assert.deepEqual(entry.frame, [dimensions.width, dimensions.height]);
  assert.equal(entry.runtimeBytes, statSync(join(projectRoot, entry.runtime)).size);
  for (const [pathField, hashField] of [
    ["approvedSource", "sourceSha256"],
    ["normalized", "normalizedSha256"],
    ["runtime", "runtimeSha256"],
  ]) {
    const file = readFileSync(join(projectRoot, entry[pathField]));
    assert.equal(createHash("sha256").update(file).digest("hex"), entry[hashField],
      `CDI-154 ${entry.key} ${pathField} changed after validation`);
  }
}

const druidCombatRoot = join(projectRoot, "assets", "design", "hero-sprites", "cdi-155");
const druidCombatImageDirectory = join(druidCombatRoot, "normalized-alpha-v1");
const druidCombatRuntimeDirectory = join(druidCombatRoot, "runtime-webp-v1");
for (const gender of ["female", "male"]) {
  const expectedPng = druidCombatSprites
    .filter((relativePath) => dirname(relativePath) === gender)
    .map((relativePath) => basename(relativePath)).sort();
  const actualPng = readdirSync(join(druidCombatImageDirectory, gender))
    .filter((file) => file.endsWith(".png")).sort();
  assert.deepEqual(actualPng, expectedPng, `CDI-155 ${gender} must contain ten normalized sprites`);
  const expectedWebp = expectedPng.map((file) => file.replace(/\.png$/, ".webp"));
  const actualWebp = readdirSync(join(druidCombatRuntimeDirectory, gender))
    .filter((file) => file.endsWith(".webp")).sort();
  assert.deepEqual(actualWebp, expectedWebp, `CDI-155 ${gender} must contain ten runtime sprites`);
}
const measuredDruidCombatSprites = druidCombatSprites.map((relativePath) => {
  const pngPath = join(druidCombatImageDirectory, relativePath);
  const dimensions = readImageInfo(pngPath);
  assert.equal(dimensions.height, 920, `${relativePath} must remain 920 px high`);
  assert.equal(dimensions.alpha, true, `${relativePath} must remain an alpha sprite`);
  assert(Math.max(...dimensions.cornerAlphas) <= 2, `${relativePath} must have transparent corners`);
  assert(dimensions.visibleBounds, `${relativePath} must contain visible pixels`);
  assert(Math.abs(dimensions.visibleBounds.maxY - 900) <= 5,
    `${relativePath} visible bottom ${dimensions.visibleBounds.maxY} must stay near y=900`);
  const webpPath = join(druidCombatRuntimeDirectory, relativePath.replace(/\.png$/, ".webp"));
  const webp = readFileSync(webpPath);
  assert.equal(webp.toString("ascii", 0, 4), "RIFF", `${webpPath} must be RIFF`);
  assert.equal(webp.toString("ascii", 8, 12), "WEBP", `${webpPath} must be WebP`);
  assert.equal(webp.toString("ascii", 12, 16), "VP8X", `${webpPath} must expose dimensions and alpha`);
  assert((webp[20] & 0x10) !== 0, `${webpPath} must preserve alpha`);
  assert.equal(1 + webp.readUIntLE(24, 3), dimensions.width);
  assert.equal(1 + webp.readUIntLE(27, 3), dimensions.height);
  assert(webp.length <= 300 * 1024, `${relativePath} exceeds the 300 KiB file budget`);
  return {
    file: relativePath,
    bytes: webp.length,
    width: dimensions.width,
    visibleBottomY: dimensions.visibleBounds.maxY,
    decodedBytes: dimensions.width * dimensions.height * 4,
  };
});
const druidCombatTotalBytes = measuredDruidCombatSprites.reduce((total, entry) => total + entry.bytes, 0);
const druidCombatSceneBytes = measuredDruidCombatSprites
  .map((entry) => entry.bytes).sort((left, right) => right - left)
  .slice(0, combatHeroLimit).reduce((total, bytes) => total + bytes, 0);
const druidCombatDecodedSceneBytes = measuredDruidCombatSprites
  .map((entry) => entry.decodedBytes).sort((left, right) => right - left)
  .slice(0, combatHeroLimit).reduce((total, bytes) => total + bytes, 0);
assert(druidCombatSceneBytes <= sceneBudgetBytes, `Four-hero CDI-155 scene exceeds ${sceneBudgetBytes} bytes`);
const druidManifest = JSON.parse(readFileSync(join(druidCombatRoot, "manifest.json"), "utf8").replace(/^\uFEFF/, ""));
assert.equal(druidManifest.entries.length, 20, "CDI-155 manifest must map twenty identities");
assert.equal(new Set(druidManifest.entries.map((entry) => entry.key)).size, 20);
for (const entry of druidManifest.entries) {
  const match = /^Druide_(Male|Female)_(\d)@combat_idle$/.exec(entry.key);
  assert(match, `CDI-155 invalid identity key ${entry.key}`);
  const gender = match[1].toLowerCase();
  const number = String(Number(match[2]) + 1).padStart(2, "0");
  const version = gender === "male" && number === "03" ? 2 : 1;
  assert.equal(entry.neutral,
    `assets/design/hero-sprites/cdi-143/normalized-alpha-v1/${gender}/druid-${gender}-${number}-v1.png`);
  assert.equal(entry.approvedSource,
    `assets/design/hero-sprites/cdi-155/validated-${gender}-v1/druid-${gender}-${number}-combat-idle-v${version}.png`);
  assert.equal(entry.normalized,
    `assets/design/hero-sprites/cdi-155/normalized-alpha-v1/${gender}/druid-${gender}-${number}-combat-idle-v${version}.png`);
  assert.equal(entry.runtime,
    `assets/design/hero-sprites/cdi-155/runtime-webp-v1/${gender}/druid-${gender}-${number}-combat-idle-v${version}.webp`);
  readFileSync(join(projectRoot, entry.neutral));
  const dimensions = readImageInfo(join(projectRoot, entry.normalized));
  assert.deepEqual(entry.frame, [dimensions.width, dimensions.height]);
  assert.equal(entry.runtimeBytes, statSync(join(projectRoot, entry.runtime)).size);
  for (const [pathField, hashField] of [
    ["approvedSource", "sourceSha256"],
    ["normalized", "normalizedSha256"],
    ["runtime", "runtimeSha256"],
  ]) {
    const file = readFileSync(join(projectRoot, entry[pathField]));
    assert.equal(createHash("sha256").update(file).digest("hex"), entry[hashField],
      `CDI-155 ${entry.key} ${pathField} changed after validation`);
  }
}

const artificerCombatSprites = ["female", "male"].flatMap((gender) => (
  Array.from({ length: 10 }, (_, index) => join(gender,
    `artificer-${gender}-${String(index + 1).padStart(2, "0")}-combat-idle-v1.png`))
));
const artificerCombatRoot = join(projectRoot, "assets", "design", "hero-sprites", "cdi-156");
const artificerCombatImageDirectory = join(artificerCombatRoot, "normalized-alpha-v1");
const artificerCombatRuntimeDirectory = join(artificerCombatRoot, "runtime-webp-v1");
for (const gender of ["female", "male"]) {
  const expectedPng = artificerCombatSprites
    .filter((relativePath) => dirname(relativePath) === gender)
    .map((relativePath) => basename(relativePath)).sort();
  const actualPng = readdirSync(join(artificerCombatImageDirectory, gender))
    .filter((file) => file.endsWith(".png")).sort();
  assert.deepEqual(actualPng, expectedPng, `CDI-156 ${gender} must contain ten normalized sprites`);
  const expectedWebp = expectedPng.map((file) => file.replace(/\.png$/, ".webp"));
  const actualWebp = readdirSync(join(artificerCombatRuntimeDirectory, gender))
    .filter((file) => file.endsWith(".webp")).sort();
  assert.deepEqual(actualWebp, expectedWebp, `CDI-156 ${gender} must contain ten runtime sprites`);
}
const measuredArtificerCombatSprites = artificerCombatSprites.map((relativePath) => {
  const pngPath = join(artificerCombatImageDirectory, relativePath);
  const dimensions = readImageInfo(pngPath);
  assert.equal(dimensions.height, 920, `${relativePath} must remain 920 px high`);
  assert.equal(dimensions.alpha, true, `${relativePath} must remain an alpha sprite`);
  assert(Math.max(...dimensions.cornerAlphas) <= 2, `${relativePath} must have transparent corners`);
  assert(dimensions.visibleBounds, `${relativePath} must contain visible pixels`);
  assert(Math.abs(dimensions.visibleBounds.maxY - 900) <= 5,
    `${relativePath} visible bottom ${dimensions.visibleBounds.maxY} must stay near y=900`);
  const webpPath = join(artificerCombatRuntimeDirectory, relativePath.replace(/\.png$/, ".webp"));
  const webp = readFileSync(webpPath);
  assert.equal(webp.toString("ascii", 0, 4), "RIFF", `${webpPath} must be RIFF`);
  assert.equal(webp.toString("ascii", 8, 12), "WEBP", `${webpPath} must be WebP`);
  assert.equal(webp.toString("ascii", 12, 16), "VP8X", `${webpPath} must expose dimensions and alpha`);
  assert((webp[20] & 0x10) !== 0, `${webpPath} must preserve alpha`);
  assert.equal(1 + webp.readUIntLE(24, 3), dimensions.width);
  assert.equal(1 + webp.readUIntLE(27, 3), dimensions.height);
  assert(webp.length <= 300 * 1024, `${relativePath} exceeds the 300 KiB file budget`);
  return {
    file: relativePath,
    bytes: webp.length,
    width: dimensions.width,
    visibleBottomY: dimensions.visibleBounds.maxY,
    decodedBytes: dimensions.width * dimensions.height * 4,
  };
});
const artificerCombatTotalBytes = measuredArtificerCombatSprites.reduce((total, entry) => total + entry.bytes, 0);
const artificerCombatSceneBytes = measuredArtificerCombatSprites
  .map((entry) => entry.bytes).sort((left, right) => right - left)
  .slice(0, combatHeroLimit).reduce((total, bytes) => total + bytes, 0);
const artificerCombatDecodedSceneBytes = measuredArtificerCombatSprites
  .map((entry) => entry.decodedBytes).sort((left, right) => right - left)
  .slice(0, combatHeroLimit).reduce((total, bytes) => total + bytes, 0);
assert(artificerCombatSceneBytes <= sceneBudgetBytes, `Four-hero CDI-156 scene exceeds ${sceneBudgetBytes} bytes`);
const artificerManifest = JSON.parse(readFileSync(join(artificerCombatRoot, "manifest.json"), "utf8").replace(/^\uFEFF/, ""));
assert.equal(artificerManifest.entries.length, 20, "CDI-156 manifest must map twenty identities");
assert.equal(new Set(artificerManifest.entries.map((entry) => entry.key)).size, 20);
for (const entry of artificerManifest.entries) {
  const match = /^Artificier_(Male|Female)_(\d)@combat_idle$/.exec(entry.key);
  assert(match, `CDI-156 invalid identity key ${entry.key}`);
  const gender = match[1].toLowerCase();
  const number = String(Number(match[2]) + 1).padStart(2, "0");
  const version = 1;
  assert.equal(entry.neutral,
    `assets/design/hero-sprites/cdi-144/normalized-alpha-v1/${gender}/artificer-${gender}-${number}-v1.png`);
  assert.equal(entry.approvedSource,
    `assets/design/hero-sprites/cdi-156/validated-${gender}-v1/artificer-${gender}-${number}-combat-idle-v${version}.png`);
  assert.equal(entry.normalized,
    `assets/design/hero-sprites/cdi-156/normalized-alpha-v1/${gender}/artificer-${gender}-${number}-combat-idle-v${version}.png`);
  assert.equal(entry.runtime,
    `assets/design/hero-sprites/cdi-156/runtime-webp-v1/${gender}/artificer-${gender}-${number}-combat-idle-v${version}.webp`);
  readFileSync(join(projectRoot, entry.neutral));
  const dimensions = readImageInfo(join(projectRoot, entry.normalized));
  assert.deepEqual(entry.frame, [dimensions.width, dimensions.height]);
  assert.equal(entry.runtimeBytes, statSync(join(projectRoot, entry.runtime)).size);
  for (const [pathField, hashField] of [
    ["approvedSource", "sourceSha256"],
    ["normalized", "normalizedSha256"],
    ["runtime", "runtimeSha256"],
  ]) {
    const file = readFileSync(join(projectRoot, entry[pathField]));
    assert.equal(createHash("sha256").update(file).digest("hex"), entry[hashField],
      `CDI-156 ${entry.key} ${pathField} changed after validation`);
  }
}

const pugilistCombatSprites = ["female", "male"].flatMap((gender) => (
  Array.from({ length: 10 }, (_, index) => join(gender,
    `pugilist-${gender}-${String(index + 1).padStart(2, "0")}-combat-idle-v${gender === "male" ? ({ 1: 2, 3: 3, 4: 2, 5: 2 })[index + 1] ?? 1 : index === 0 ? 2 : 1}.png`))
));
const pugilistCombatRoot = join(projectRoot, "assets", "design", "hero-sprites", "cdi-157");
const pugilistCombatImageDirectory = join(pugilistCombatRoot, "normalized-alpha-v1");
const pugilistCombatRuntimeDirectory = join(pugilistCombatRoot, "runtime-webp-v1");
for (const gender of ["female", "male"]) {
  const expectedPng = pugilistCombatSprites
    .filter((relativePath) => dirname(relativePath) === gender)
    .map((relativePath) => basename(relativePath)).sort();
  const actualPng = readdirSync(join(pugilistCombatImageDirectory, gender))
    .filter((file) => file.endsWith(".png")).sort();
  assert.deepEqual(actualPng, expectedPng, `CDI-157 ${gender} must contain ten normalized sprites`);
  const expectedWebp = expectedPng.map((file) => file.replace(/\.png$/, ".webp"));
  const actualWebp = readdirSync(join(pugilistCombatRuntimeDirectory, gender))
    .filter((file) => file.endsWith(".webp")).sort();
  assert.deepEqual(actualWebp, expectedWebp, `CDI-157 ${gender} must contain ten runtime sprites`);
}
const measuredPugilistCombatSprites = pugilistCombatSprites.map((relativePath) => {
  const pngPath = join(pugilistCombatImageDirectory, relativePath);
  const dimensions = readImageInfo(pngPath);
  assert.equal(dimensions.height, 920, `${relativePath} must remain 920 px high`);
  assert.equal(dimensions.alpha, true, `${relativePath} must remain an alpha sprite`);
  assert(Math.max(...dimensions.cornerAlphas) <= 2, `${relativePath} must have transparent corners`);
  assert(dimensions.visibleBounds, `${relativePath} must contain visible pixels`);
  assert(Math.abs(dimensions.visibleBounds.maxY - 900) <= 5,
    `${relativePath} visible bottom ${dimensions.visibleBounds.maxY} must stay near y=900`);
  const webpPath = join(pugilistCombatRuntimeDirectory, relativePath.replace(/\.png$/, ".webp"));
  const webp = readFileSync(webpPath);
  assert.equal(webp.toString("ascii", 0, 4), "RIFF", `${webpPath} must be RIFF`);
  assert.equal(webp.toString("ascii", 8, 12), "WEBP", `${webpPath} must be WebP`);
  assert.equal(webp.toString("ascii", 12, 16), "VP8X", `${webpPath} must expose dimensions and alpha`);
  assert((webp[20] & 0x10) !== 0, `${webpPath} must preserve alpha`);
  assert.equal(1 + webp.readUIntLE(24, 3), dimensions.width);
  assert.equal(1 + webp.readUIntLE(27, 3), dimensions.height);
  assert(webp.length <= 300 * 1024, `${relativePath} exceeds the 300 KiB file budget`);
  return {
    file: relativePath,
    bytes: webp.length,
    width: dimensions.width,
    visibleBottomY: dimensions.visibleBounds.maxY,
    decodedBytes: dimensions.width * dimensions.height * 4,
  };
});
const pugilistCombatTotalBytes = measuredPugilistCombatSprites.reduce((total, entry) => total + entry.bytes, 0);
const pugilistCombatSceneBytes = measuredPugilistCombatSprites
  .map((entry) => entry.bytes).sort((left, right) => right - left)
  .slice(0, combatHeroLimit).reduce((total, bytes) => total + bytes, 0);
const pugilistCombatDecodedSceneBytes = measuredPugilistCombatSprites
  .map((entry) => entry.decodedBytes).sort((left, right) => right - left)
  .slice(0, combatHeroLimit).reduce((total, bytes) => total + bytes, 0);
assert(pugilistCombatSceneBytes <= sceneBudgetBytes, `Four-hero CDI-157 scene exceeds ${sceneBudgetBytes} bytes`);
const pugilistManifest = JSON.parse(readFileSync(join(pugilistCombatRoot, "manifest.json"), "utf8").replace(/^\uFEFF/, ""));
assert.equal(pugilistManifest.entries.length, 20, "CDI-157 manifest must map twenty identities");
assert.equal(new Set(pugilistManifest.entries.map((entry) => entry.key)).size, 20);
for (const entry of pugilistManifest.entries) {
  const match = /^Pugiliste_(Male|Female)_(\d)@combat_idle$/.exec(entry.key);
  assert(match, `CDI-157 invalid identity key ${entry.key}`);
  const gender = match[1].toLowerCase();
  const number = String(Number(match[2]) + 1).padStart(2, "0");
  const version = gender === "male" ? ({ 1: 2, 3: 3, 4: 2, 5: 2 })[Number(number)] ?? 1 : number === "01" ? 2 : 1;
  assert.equal(entry.neutral,
    `assets/design/hero-sprites/cdi-145/normalized-alpha-v1/${gender}/pugilist-${gender}-${number}-v1.png`);
  assert.equal(entry.approvedSource,
    `assets/design/hero-sprites/cdi-157/validated-${gender}-v1/pugilist-${gender}-${number}-combat-idle-v${version}.png`);
  assert.equal(entry.normalized,
    `assets/design/hero-sprites/cdi-157/normalized-alpha-v1/${gender}/pugilist-${gender}-${number}-combat-idle-v${version}.png`);
  assert.equal(entry.runtime,
    `assets/design/hero-sprites/cdi-157/runtime-webp-v1/${gender}/pugilist-${gender}-${number}-combat-idle-v${version}.webp`);
  const { neutralHead: n, combatHead: c, scale, pivotX } = entry.calibration;
  const measuredScale = Math.round(100 * ((n[2] - n[1]) / (c[2] - c[1])) ** 0.75
    * ((n[2] - n[0]) / (c[2] - c[0])) ** 0.25) / 100;
  assert.equal(entry.calibration.landmarkScale ?? scale, measuredScale, entry.key + " anatomical scale mismatch");
  if (scale !== measuredScale) {
    assert(entry.calibration.visualAdjustment?.trim(), entry.key + " missing user scaling adjustment");
  }
  assert(scale > 0.4 && scale < 1 && pivotX > 0 && pivotX < 1);
  const dimensions = readImageInfo(join(projectRoot, entry.normalized));
  assert.deepEqual(entry.frame, [dimensions.width, dimensions.height]);
  assert.equal(entry.runtimeBytes, statSync(join(projectRoot, entry.runtime)).size);
  for (const [pathField, hashField] of [
    ["approvedSource", "sourceSha256"],
    ["neutral", "neutralSha256"],
    ["normalized", "normalizedSha256"],
    ["runtime", "runtimeSha256"],
  ]) {
    const file = readFileSync(join(projectRoot, entry[pathField]));
    assert.equal(createHash("sha256").update(file).digest("hex"), entry[hashField],
      `CDI-157 ${entry.key} ${pathField} changed after validation`);
  }
}

// The client loads these sets from runtime-webp-v1 (scripts/assets/encode-hero-runtime-webp.mjs);
// the normalized PNGs checked above remain the masters. Every master needs a matching WebP.
const heroRuntimeWebpSets = [
  "cdi-136", "cdi-137", "cdi-138", "cdi-139", "cdi-140", "cdi-141", "cdi-142",
  "cdi-143", "cdi-144", "cdi-145", "cdi-148", "cdi-149", "cdi-150", "cdi-151",
];
let heroRuntimeWebpCount = 0;
let heroRuntimeWebpBytes = 0;
for (const set of heroRuntimeWebpSets) {
  for (const gender of ["female", "male"]) {
    const masterDirectory = join(projectRoot, "assets", "design", "hero-sprites", set, "normalized-alpha-v1", gender);
    const runtimeDirectory = join(projectRoot, "assets", "design", "hero-sprites", set, "runtime-webp-v1", gender);
    const masters = readdirSync(masterDirectory).filter((file) => file.endsWith(".png")).sort();
    const runtimes = readdirSync(runtimeDirectory).filter((file) => file.endsWith(".webp")).sort();
    assert.deepEqual(runtimes, masters.map((file) => file.replace(/\.png$/, ".webp")),
      `${set} ${gender} runtime WebP files must match the normalized masters`);
    for (const file of masters) {
      const master = readImageInfo(join(masterDirectory, file));
      const webpPath = join(runtimeDirectory, file.replace(/\.png$/, ".webp"));
      const webp = readFileSync(webpPath);
      assert.equal(webp.toString("ascii", 0, 4), "RIFF", `${webpPath} must be RIFF`);
      assert.equal(webp.toString("ascii", 8, 12), "WEBP", `${webpPath} must be WebP`);
      assert.equal(webp.toString("ascii", 12, 16), "VP8X", `${webpPath} must expose dimensions and alpha`);
      assert((webp[20] & 0x10) !== 0, `${webpPath} must preserve alpha`);
      assert.equal(1 + webp.readUIntLE(24, 3), master.width, `${webpPath} width must match its master`);
      assert.equal(1 + webp.readUIntLE(27, 3), master.height, `${webpPath} height must match its master`);
      heroRuntimeWebpCount += 1;
      heroRuntimeWebpBytes += webp.length;
    }
  }
}

console.log(JSON.stringify({
  heroRuntimeWebp: { sets: heroRuntimeWebpSets.length, files: heroRuntimeWebpCount, totalBytes: heroRuntimeWebpBytes },
  pugilistCombatSprites: pugilistCombatSprites.length,
  pugilistCombatMetrics: { totalBytes: pugilistCombatTotalBytes, largestFourSceneBytes: pugilistCombatSceneBytes, decodedLargestFourSceneBytes: pugilistCombatDecodedSceneBytes, largestFileBytes: Math.max(...measuredPugilistCombatSprites.map((entry) => entry.bytes)) },
  artificerCombatSprites: artificerCombatSprites.length,
  artificerCombatMetrics: {
    totalBytes: artificerCombatTotalBytes,
    largestFourSceneBytes: artificerCombatSceneBytes,
    decodedLargestFourSceneBytes: artificerCombatDecodedSceneBytes,
    largestFileBytes: Math.max(...measuredArtificerCombatSprites.map((entry) => entry.bytes)),
  },
  heroSheets: heroSheets.length,
  noviceSprites: noviceSprites.length,
  warriorSprites: warriorSprites.length,
  warriorMetrics: {
    totalBytes: warriorTotalBytes,
    largestFourSceneBytes: warriorSceneBytes,
    decodedBytesPerSprite: warriorDecodedBytesPerSprite,
    decodedFourHeroSceneBytes: warriorDecodedSceneBytes,
  },
  rogueSprites: rogueSprites.length,
  rogueMetrics: {
    totalBytes: rogueTotalBytes,
    largestFourSceneBytes: rogueSceneBytes,
    decodedBytesPerSprite: rogueDecodedBytesPerSprite,
    decodedFourHeroSceneBytes: rogueDecodedSceneBytes,
  },
  archerSprites: archerSprites.length,
  archerMetrics: {
    totalBytes: archerTotalBytes,
    largestFourSceneBytes: archerSceneBytes,
    decodedBytesPerSprite: archerDecodedBytesPerSprite,
    decodedFourHeroSceneBytes: archerDecodedSceneBytes,
  },
  mageSprites: mageSprites.length,
  mageMetrics: {
    totalBytes: mageTotalBytes,
    largestFourSceneBytes: mageSceneBytes,
    decodedBytesPerSprite: mageDecodedBytesPerSprite,
    decodedFourHeroSceneBytes: mageDecodedSceneBytes,
  },
  acolyteSprites: acolyteSprites.length,
  acolyteMetrics: {
    totalBytes: acolyteTotalBytes,
    largestFourSceneBytes: acolyteSceneBytes,
    decodedBytesPerSprite: acolyteDecodedBytesPerSprite,
    decodedFourHeroSceneBytes: acolyteDecodedSceneBytes,
  },
  aedeSprites: aedeSprites.length,
  aedeMetrics: {
    totalBytes: aedeTotalBytes,
    largestFourSceneBytes: aedeSceneBytes,
    decodedBytesPerSprite: aedeDecodedBytesPerSprite,
    decodedFourHeroSceneBytes: aedeDecodedSceneBytes,
  },
  druidSprites: druidSprites.length,
  druidMetrics: {
    totalBytes: druidTotalBytes,
    largestFourSceneBytes: druidSceneBytes,
    decodedBytesPerSprite: druidDecodedBytesPerSprite,
    decodedFourHeroSceneBytes: druidDecodedSceneBytes,
  },
  artificerSprites: artificerSprites.length,
  artificerMetrics: {
    totalBytes: artificerTotalBytes,
    largestFourSceneBytes: artificerSceneBytes,
    decodedBytesPerSprite: artificerDecodedBytesPerSprite,
    decodedFourHeroSceneBytes: artificerDecodedSceneBytes,
  },
  pugilistSprites: pugilistSprites.length,
  pugilistMetrics: {
    totalBytes: pugilistTotalBytes,
    largestFourSceneBytes: pugilistSceneBytes,
    decodedBytesPerSprite: pugilistDecodedBytesPerSprite,
    decodedFourHeroSceneBytes: pugilistDecodedSceneBytes,
  },
  noviceCombatSprites: noviceCombatSprites.length,
  noviceCombatMetrics: {
    totalBytes: noviceCombatTotalBytes,
    largestFourSceneBytes: noviceCombatSceneBytes,
    decodedBytesPerSprite: noviceCombatDecodedBytesPerSprite,
    decodedFourHeroSceneBytes: noviceCombatDecodedSceneBytes,
  },
  warriorCombatSprites: warriorCombatSprites.length,
  warriorCombatMetrics: {
    totalBytes: warriorCombatTotalBytes,
    largestFourSceneBytes: warriorCombatSceneBytes,
    decodedLargestFourSceneBytes: warriorCombatDecodedSceneBytes,
    minimumWidth: Math.min(...measuredWarriorCombatSprites.map((entry) => entry.width)),
    maximumWidth: Math.max(...measuredWarriorCombatSprites.map((entry) => entry.width)),
    height: 920,
    visibleBottomY: 900,
  },
  rogueCombatSprites: rogueCombatSprites.length,
  rogueCombatMetrics: {
    totalBytes: rogueCombatTotalBytes,
    largestFourSceneBytes: rogueCombatSceneBytes,
    decodedLargestFourSceneBytes: rogueCombatDecodedSceneBytes,
    minimumWidth: Math.min(...measuredRogueCombatSprites.map((entry) => entry.width)),
    maximumWidth: Math.max(...measuredRogueCombatSprites.map((entry) => entry.width)),
    height: 920,
    visibleBottomYRange: [
      Math.min(...measuredRogueCombatSprites.map((entry) => entry.visibleBottomY)),
      Math.max(...measuredRogueCombatSprites.map((entry) => entry.visibleBottomY)),
    ],
  },
  archerCombatSprites: archerCombatSprites.length,
  archerCombatMetrics: {
    totalBytes: archerCombatTotalBytes,
    largestFourSceneBytes: archerCombatSceneBytes,
    decodedLargestFourSceneBytes: archerCombatDecodedSceneBytes,
    minimumWidth: Math.min(...measuredArcherCombatSprites.map((entry) => entry.width)),
    maximumWidth: Math.max(...measuredArcherCombatSprites.map((entry) => entry.width)),
    height: 920,
    visibleBottomYRange: [
      Math.min(...measuredArcherCombatSprites.map((entry) => entry.visibleBottomY)),
      Math.max(...measuredArcherCombatSprites.map((entry) => entry.visibleBottomY)),
    ],
  },
  mageCombatSprites: mageCombatSprites.length,
  mageCombatMetrics: {
    totalBytes: mageCombatTotalBytes,
    largestFourSceneBytes: mageCombatSceneBytes,
    decodedLargestFourSceneBytes: mageCombatDecodedSceneBytes,
    minimumWidth: Math.min(...measuredMageCombatSprites.map((entry) => entry.width)),
    maximumWidth: Math.max(...measuredMageCombatSprites.map((entry) => entry.width)),
    height: 920,
    visibleBottomYRange: [
      Math.min(...measuredMageCombatSprites.map((entry) => entry.visibleBottomY)),
      Math.max(...measuredMageCombatSprites.map((entry) => entry.visibleBottomY)),
    ],
  },
  acolyteCombatSprites: acolyteCombatSprites.length,
  acolyteCombatMetrics: {
    totalBytes: acolyteCombatTotalBytes,
    largestFourSceneBytes: acolyteCombatSceneBytes,
    decodedLargestFourSceneBytes: acolyteCombatDecodedSceneBytes,
    minimumWidth: Math.min(...measuredAcolyteCombatSprites.map((entry) => entry.width)),
    maximumWidth: Math.max(...measuredAcolyteCombatSprites.map((entry) => entry.width)),
    height: 920,
    visibleBottomYRange: [
      Math.min(...measuredAcolyteCombatSprites.map((entry) => entry.visibleBottomY)),
      Math.max(...measuredAcolyteCombatSprites.map((entry) => entry.visibleBottomY)),
    ],
  },
  aedeCombatSprites: aedeCombatSprites.length,
  aedeCombatMetrics: {
    totalBytes: aedeCombatTotalBytes,
    largestFourSceneBytes: aedeCombatSceneBytes,
    decodedLargestFourSceneBytes: aedeCombatDecodedSceneBytes,
    minimumWidth: Math.min(...measuredAedeCombatSprites.map((entry) => entry.width)),
    maximumWidth: Math.max(...measuredAedeCombatSprites.map((entry) => entry.width)),
    height: 920,
    visibleBottomYRange: [
      Math.min(...measuredAedeCombatSprites.map((entry) => entry.visibleBottomY)),
      Math.max(...measuredAedeCombatSprites.map((entry) => entry.visibleBottomY)),
    ],
  },
  druidCombatSprites: druidCombatSprites.length,
  druidCombatMetrics: {
    totalBytes: druidCombatTotalBytes,
    largestFourSceneBytes: druidCombatSceneBytes,
    decodedLargestFourSceneBytes: druidCombatDecodedSceneBytes,
    minimumWidth: Math.min(...measuredDruidCombatSprites.map((entry) => entry.width)),
    maximumWidth: Math.max(...measuredDruidCombatSprites.map((entry) => entry.width)),
    height: 920,
    visibleBottomYRange: [
      Math.min(...measuredDruidCombatSprites.map((entry) => entry.visibleBottomY)),
      Math.max(...measuredDruidCombatSprites.map((entry) => entry.visibleBottomY)),
    ],
  },
  heroIdentities: heroSheets.length * 20
    + noviceSprites.length * 2
    + warriorSprites.length * 2
    + rogueSprites.length * 2
    + archerSprites.length * 2
    + mageSprites.length * 2
    + acolyteSprites.length * 2
    + aedeSprites.length * 2
    + druidSprites.length * 2
    + artificerSprites.length * 2
    + pugilistSprites.length * 2,
  sceneBudgetBytes,
  undercityPacks: measuredPacks,
  encounterBytes,
  encounterAssets: measuredEncounters,
  encounterScenes: measuredEncounterScenes,
}, null, 2));
