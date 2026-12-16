import { z } from "zod";

const positiveNumber = z.number().finite().positive();

export const DETCostsConfigSchema = z.object({
  basementCeiling: positiveNumber,
  outerWall: positiveNumber,
  topFloorCeiling: positiveNumber,
  flatRoof: positiveNumber,
  pitchedRoofFromAbove: positiveNumber,
  pitchedRoofFromBelow: positiveNumber,
  entranceDoor: positiveNumber,
  windows: positiveNumber,
  roofWindows: positiveNumber,
  facadeScaffolding: positiveNumber,
  baseConstructionPriceIndex: positiveNumber,
  currentConstructionPriceIndex: positiveNumber,
  source: z.string().regex(/\S/),
  date: z.string().date(),
});

export type DETCostsConfig = z.infer<typeof DETCostsConfigSchema>;
