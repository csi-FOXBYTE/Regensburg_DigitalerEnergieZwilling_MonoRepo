import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { validateConfig, validateAndMigrate } from "../../src/validators/index.js";
import { DEFAULT_CONFIG } from "../../src/types/config/default-config.js";
import { baseConfig } from "./fixtures.js";

const numericFields = [
  "basementCeiling", "outerWall", "topFloorCeiling", "flatRoof",
  "pitchedRoofFromAbove", "pitchedRoofFromBelow", "entranceDoor", "windows",
  "roofWindows", "facadeScaffolding", "baseConstructionPriceIndex",
  "currentConstructionPriceIndex",
] as const;

describe("renovation cost configuration", () => {
  test("requires costs and supplies valid synthetic defaults with equal indices", () => {
    assert.equal(validateConfig(DEFAULT_CONFIG).success, true);
    assert.equal(DEFAULT_CONFIG.costs.baseConstructionPriceIndex,
      DEFAULT_CONFIG.costs.currentConstructionPriceIndex);
    const { costs, ...legacy } = baseConfig();
    assert.ok(costs);
    assert.equal(validateConfig(legacy).success, false);
  });

  for (const field of numericFields) {
    test(`${field} accepts positive fractions and finite values without caps`, () => {
      for (const value of [0.001, 12.75, Number.MAX_VALUE]) {
        const config = baseConfig();
        config.costs[field] = value;
        assert.equal(validateConfig(config).success, true);
      }
    });

    test(`${field} rejects zero, negatives, nonfinite, missing and nonnumeric values`, () => {
      for (const value of [0, -0.5, NaN, Infinity, -Infinity, "12.75", null, undefined, true]) {
        const config = baseConfig();
        Object.assign(config.costs, { [field]: value });
        const result = validateConfig(config);
        assert.equal(result.success, false, `${field}: ${String(value)}`);
        if (!result.success) {
          assert.ok(result.issues.some((issue) => issue.path === `costs.${field}`));
        }
      }
    });
  }

  test("accepts an index below the base index without ordering constraints", () => {
    const config = baseConfig();
    config.costs.baseConstructionPriceIndex = 5;
    config.costs.currentConstructionPriceIndex = 0.25;
    assert.equal(validateConfig(config).success, true);
  });

  test("requires nonblank attribution and an actual calendar date", () => {
    for (const source of ["", " \t\n", null, undefined]) {
      const config = baseConfig();
      Object.assign(config.costs, { source });
      assert.equal(validateConfig(config).success, false);
    }
    for (const date of ["", "2026-02-30", "2026-13-01", "01.02.2026", null]) {
      const config = baseConfig();
      Object.assign(config.costs, { date });
      assert.equal(validateConfig(config).success, false);
    }
  });

  test("migrates only a missing costs section and preserves unrelated configuration", () => {
    const { costs: _costs, ...legacy } = baseConfig();
    legacy.general.defaultPeoplePerApartment = 4.75;
    const result = validateAndMigrate(legacy);
    assert.equal(result.success, true);
    assert.equal(result.migrated, true);
    if (!result.success) return;
    assert.deepEqual(result.data.costs, DEFAULT_CONFIG.costs);
    const { costs, ...rest } = result.data;
    assert.deepEqual(rest, legacy);
    assert.equal(validateConfig(result.data).success, true);
    costs.outerWall = 0.125;
    costs.currentConstructionPriceIndex = 2.5;
    const repeated = validateAndMigrate(result.data);
    assert.equal(repeated.success, true);
    assert.equal(repeated.migrated, false);
    if (repeated.success) assert.deepEqual(repeated.data, result.data);
  });

  test("does not repair malformed, partial or invalid existing costs", () => {
    for (const costs of [null, "invalid", {}, { ...baseConfig().costs, windows: 0 }]) {
      const config = { ...baseConfig(), costs };
      const before = structuredClone(config);
      const result = validateAndMigrate(config);
      assert.equal(result.success, false);
      assert.equal(result.migrated, false);
      assert.deepEqual(config, before);
    }
  });
});
