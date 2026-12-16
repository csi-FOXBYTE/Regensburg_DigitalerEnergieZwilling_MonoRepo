// Independently invented prices; only the persistent IDs come from requirements.
export const syntheticMeasures = [
  ["BKI-b0241aec-733a-440a-8cd5-b6c3451e3688", 1.25],
  ["BKI-3d675d0b-9dcf-4ada-9129-2a8847ecea42", 2.25],
  ["BKI-06f3dfef-0fb1-454b-9059-9d20700bfe65", 3.25],
  ["BKI-7eb499ec-101a-4ec7-8a0e-68705887c6bf", 4.25],
  ["BKI-d93c2d5a-67b8-4126-99b2-3b948c174a7c", 5.25],
  ["BKI-526e1e10-031f-413e-a8cd-f38823570704", 6.25],
  ["BKI-8af83af1-c0e2-42b9-bea8-2518a0b65903", 7.25],
  ["BKI-197dddeb-f095-49f8-a07c-224b25fc5a07", 8.25],
  ["BKI-ef10f484-cb9e-467a-96ca-a234d09b5b36", 9.25],
  ["BKI-640443ea-619e-42f1-86d0-401ae30c1a42", 10.25],
] as const;

export function syntheticExport() {
  return {
    constructionPriceIndex: 0.75,
    source: "Synthetische Testquelle",
    exportDate: "2026-03-04",
    costReferencePeriod: "1999-01-01",
    regionalFactor: 9,
    measures: syntheticMeasures.map(([id, netUnitCost]) => ({
      id: String(id), netUnitCost: Number(netUnitCost), title: "Unabhängiger Testtitel",
      elements: [{ netUnitCost: 9876.5 }],
    })),
  };
}

export const expectedCosts = {
  basementCeiling: 1.25,
  outerWall: 2.25,
  topFloorCeiling: 3.25,
  flatRoof: 4.25,
  pitchedRoofFromAbove: 5.25,
  pitchedRoofFromBelow: 6.25,
  entranceDoor: 7.25,
  windows: 8.25,
  roofWindows: 9.25,
  facadeScaffolding: 10.25,
  baseConstructionPriceIndex: 0.75,
  currentConstructionPriceIndex: 0.75,
  source: "Synthetische Testquelle",
  date: "2026-03-04",
};
