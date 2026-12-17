import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { DETEnergyCaluclator } from "../../src/calculators/energy/index.js";
import { generateInsulationRenovations } from "../../src/types/renovation/generate.js";
import { baseConfig, baseInput } from "../validators/fixtures.js";

function indexedConfig() {
  const config = baseConfig();
  config.costs.baseConstructionPriceIndex = 100;
  config.costs.currentConstructionPriceIndex = 125;
  return config;
}

describe("renovation costs", () => {
  test("divides the current index by the base index, including price decreases", () => {
    const config = indexedConfig();
    config.costs.currentConstructionPriceIndex = 87.5;
    const ctx = DETEnergyCaluclator({ config, input: baseInput() });

    assert.equal(ctx.get("constructionPriceIndexFactor"), 0.875);
  });

  test("prices flat roofs and roof windows separately using their resolved areas", () => {
    const config = indexedConfig();
    const input = baseInput();
    input.roof.isFlatRoof = true;
    input.roof.area = 120;
    input.roofWindows.area = 15;
    const ctx = DETEnergyCaluclator({ config, input });

    assert.equal(ctx.get("roofRenovationCost"), 105 * config.costs.flatRoof * 1.25);
    assert.equal(ctx.get("roofWindowsRenovationCost"), 15 * config.costs.roofWindows * 1.25);
  });

  for (const insulationType of ["aboveRafter", "betweenRafter"] as const) {
    test(`uses the from-above price for ${insulationType} and deducts estimated windows`, () => {
      const config = indexedConfig();
      const input = baseInput();
      input.roof.isFlatRoof = false;
      input.roof.insulationType = insulationType;
      input.roof.area = 100;
      config.windows.roofAreaFactor = 0.1;
      const ctx = DETEnergyCaluclator({ config, input });

      assert.equal(ctx.get("roofRenovationCost"), 90 * config.costs.pitchedRoofFromAbove * 1.25);
      assert.equal(ctx.get("roofWindowsRenovationCost"), 10 * config.costs.roofWindows * 1.25);
    });
  }

  test("uses each floor's own area and the basement ceiling rate even for a slab", () => {
    const config = indexedConfig();
    const input = baseInput();
    input.topFloor.area = 80;
    input.bottomFloor.area = 90;
    input.bottomFloor.hasBasement = false;
    const ctx = DETEnergyCaluclator({ config, input });

    assert.equal(ctx.get("topFloorRenovationCost"), 80 * config.costs.topFloorCeiling * 1.25);
    assert.equal(ctx.get("bottomFloorRenovationCost"), 90 * config.costs.basementCeiling * 1.25);
  });

  test("prices net walls and windows separately without scaffolding or an entrance door", () => {
    const config = indexedConfig();
    const input = baseInput();
    input.outerWall.area = 200;
    input.exteriorWallWindows.area = 25;
    const ctx = DETEnergyCaluclator({ config, input });

    assert.equal(ctx.get("outerWallsRenovationCost"), 175 * config.costs.outerWall * 1.25);
    assert.equal(ctx.get("outerWindowsRenovationCost"), 25 * config.costs.windows * 1.25);
  });

  test("clamps net roof and wall areas to zero when windows exceed them", () => {
    const input = baseInput();
    input.roofWindows.area = input.roof.area + 1;
    input.outerWall.area = 200;
    input.exteriorWallWindows.area = 201;
    const ctx = DETEnergyCaluclator({ config: indexedConfig(), input });

    assert.equal(ctx.get("roofRenovationCost"), 0);
    assert.equal(ctx.get("outerWallsRenovationCost"), 0);
  });
});

describe("selected renovation costs", () => {
  test("no selection has zero setup and total while individual costs remain available", () => {
    const config = indexedConfig();
    const input = baseInput();
    const ctx = DETEnergyCaluclator({ config, input });

    assert.equal(ctx.get("constructionSetupCost"), 0);
    assert.equal(ctx.get("totalRenovationCost"), 0);
    assert.equal(ctx.get("outerWindowsRenovationCost"), 40 * config.costs.windows * 1.25);
  });

  test("selecting both floors adds only their individual costs", () => {
    const config = indexedConfig();
    const input = baseInput();
    input.topFloor.hasAttic = true;
    input.topFloor.isAtticHeated = false;
    const options = generateInsulationRenovations(config, input, (key) => key);
    const selectedRenovations = options.filter(
      ({ id }) => id === "envelope_topFloor" || id === "envelope_bottomFloor",
    );
    const ctx = DETEnergyCaluclator({ config, input, selectedRenovations });

    assert.equal(ctx.get("constructionSetupCost"), 0);
    assert.equal(
      ctx.get("totalRenovationCost"),
      ctx.get("topFloorRenovationCost") + ctx.get("bottomFloorRenovationCost"),
    );
  });

  for (const key of ["roof", "outerWalls", "outerWindows", "roofWindows"] as const) {
    test(`${key} alone requires scaffolding over the full exposed wall area`, () => {
      const config = indexedConfig();
      const input = baseInput();
      input.topFloor.hasAttic = false;
      input.outerWall.area = 180;
      const options = generateInsulationRenovations(config, input, (key) => key);
      const selectedRenovations = options.filter(({ id }) => id === `envelope_${key}`);
      const ctx = DETEnergyCaluclator({ config, input, selectedRenovations });
      const setup = 180 * config.costs.facadeScaffolding * 1.25;

      assert.equal(ctx.get("constructionSetupCost"), setup);
      assert.equal(ctx.get("totalRenovationCost"), setup + ctx.get(`${key}RenovationCost`));
    });
  }

  test("multiple selections share one setup charge and leave individual prices unchanged", () => {
    const config = indexedConfig();
    const input = baseInput();
    input.topFloor.hasAttic = false;
    const options = generateInsulationRenovations(config, input, (key) => key);
    const selectedRenovations = options.filter(
      ({ id }) => id === "envelope_roof" || id === "envelope_outerWalls" || id === "envelope_bottomFloor",
    );
    const prices = DETEnergyCaluclator({ config, input });
    const ctx = DETEnergyCaluclator({ config, input, selectedRenovations });

    assert.equal(ctx.get("roofRenovationCost"), prices.get("roofRenovationCost"));
    assert.equal(ctx.get("outerWindowsRenovationCost"), prices.get("outerWindowsRenovationCost"));
    assert.equal(
      ctx.get("totalRenovationCost"),
      200 * config.costs.facadeScaffolding * 1.25 +
        prices.get("roofRenovationCost") +
        prices.get("outerWallsRenovationCost") +
        prices.get("bottomFloorRenovationCost"),
    );
  });
});
