import type { Resolver } from "../../../engine/index.js";
import { insulationKeys } from "../../../types/renovation/renovation.js";
import type { DETCalculatorContext, DETCalculatorRegistry } from "../";

declare module "../" {
  interface DETCalculatorRegistry {
    constructionPriceIndexFactor: number;
    roofRenovationCost: number;
    topFloorRenovationCost: number;
    bottomFloorRenovationCost: number;
    outerWallsRenovationCost: number;
    outerWindowsRenovationCost: number;
    roofWindowsRenovationCost: number;
    constructionSetupCost: number;
    totalRenovationCost: number;
  }
}

export const constructionPriceIndexFactor = {
  key: "constructionPriceIndexFactor",
  resolve: (ctx) => {
    const { currentConstructionPriceIndex, baseConstructionPriceIndex } = ctx.input.config.costs;
    return currentConstructionPriceIndex / baseConstructionPriceIndex;
  },
} satisfies Resolver<DETCalculatorContext, DETCalculatorRegistry, "constructionPriceIndexFactor">;

export const roofRenovationCost = {
  key: "roofRenovationCost",
  resolve: (ctx) => {
    const { costs } = ctx.input.config;
    const area = Math.max(0, ctx.get("roofArea") - ctx.get("roofWindowsArea"));
    // Both pitched-roof insulation variants are priced from above.
    const rate = ctx.get("isFlatRoof") ? costs.flatRoof : costs.pitchedRoofFromAbove;
    return area * rate * ctx.get("constructionPriceIndexFactor");
  },
} satisfies Resolver<DETCalculatorContext, DETCalculatorRegistry, "roofRenovationCost">;

export const topFloorRenovationCost = {
  key: "topFloorRenovationCost",
  resolve: (ctx) =>
    ctx.get("topFloorArea") *
    ctx.input.config.costs.topFloorCeiling *
    ctx.get("constructionPriceIndexFactor"),
} satisfies Resolver<DETCalculatorContext, DETCalculatorRegistry, "topFloorRenovationCost">;

export const bottomFloorRenovationCost = {
  key: "bottomFloorRenovationCost",
  // The basement ceiling rate also covers floor slabs.
  resolve: (ctx) =>
    ctx.get("bottomFloorArea") *
    ctx.input.config.costs.basementCeiling *
    ctx.get("constructionPriceIndexFactor"),
} satisfies Resolver<DETCalculatorContext, DETCalculatorRegistry, "bottomFloorRenovationCost">;

export const outerWallsRenovationCost = {
  key: "outerWallsRenovationCost",
  resolve: (ctx) => {
    const area = Math.max(0, ctx.get("outerWallArea") - ctx.get("exteriorWallWindowsArea"));
    return area * ctx.input.config.costs.outerWall * ctx.get("constructionPriceIndexFactor");
  },
} satisfies Resolver<DETCalculatorContext, DETCalculatorRegistry, "outerWallsRenovationCost">;

export const outerWindowsRenovationCost = {
  key: "outerWindowsRenovationCost",
  resolve: (ctx) =>
    ctx.get("exteriorWallWindowsArea") *
    ctx.input.config.costs.windows *
    ctx.get("constructionPriceIndexFactor"),
} satisfies Resolver<DETCalculatorContext, DETCalculatorRegistry, "outerWindowsRenovationCost">;

export const roofWindowsRenovationCost = {
  key: "roofWindowsRenovationCost",
  resolve: (ctx) =>
    ctx.get("roofWindowsArea") *
    ctx.input.config.costs.roofWindows *
    ctx.get("constructionPriceIndexFactor"),
} satisfies Resolver<DETCalculatorContext, DETCalculatorRegistry, "roofWindowsRenovationCost">;

function selectedInsulationKeys({ selectedRenovations }: DETCalculatorContext) {
  return insulationKeys.filter((key) =>
    selectedRenovations?.some(({ id }) => id === `envelope_${key}`),
  );
}

export const constructionSetupCost = {
  key: "constructionSetupCost",
  resolve: (ctx) => {
    const needsScaffolding = selectedInsulationKeys(ctx.input).some(
      (key) => key !== "topFloor" && key !== "bottomFloor",
    );
    if (!needsScaffolding) return 0;
    return (
      ctx.get("outerWallArea") *
      ctx.input.config.costs.facadeScaffolding *
      ctx.get("constructionPriceIndexFactor")
    );
  },
} satisfies Resolver<DETCalculatorContext, DETCalculatorRegistry, "constructionSetupCost">;

export const totalRenovationCost = {
  key: "totalRenovationCost",
  resolve: (ctx) => {
    let total = ctx.get("constructionSetupCost");
    for (const key of selectedInsulationKeys(ctx.input)) {
      total += ctx.get(`${key}RenovationCost`);
    }
    return total;
  },
} satisfies Resolver<DETCalculatorContext, DETCalculatorRegistry, "totalRenovationCost">;

export default [
  constructionPriceIndexFactor,
  roofRenovationCost,
  topFloorRenovationCost,
  bottomFloorRenovationCost,
  outerWallsRenovationCost,
  outerWindowsRenovationCost,
  roofWindowsRenovationCost,
  constructionSetupCost,
  totalRenovationCost,
];
