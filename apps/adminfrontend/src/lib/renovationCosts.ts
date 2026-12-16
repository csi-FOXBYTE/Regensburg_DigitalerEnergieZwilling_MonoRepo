import {
  DETCostsConfigSchema,
  type DETCostsConfig,
} from "@csi-foxbyte/regensburg_digitalerenergiezwilling_energycalculationcore";

export const RENOVATION_COST_FIELDS = [
  {
    key: "basementCeiling",
    label: "Kellerdeckendämmung",
    unit: "€/m²",
    id: "BKI-b0241aec-733a-440a-8cd5-b6c3451e3688",
  },
  {
    key: "outerWall",
    label: "Außenwand WDVS",
    unit: "€/m²",
    id: "BKI-3d675d0b-9dcf-4ada-9129-2a8847ecea42",
  },
  {
    key: "topFloorCeiling",
    label: "Oberste Geschossdecke",
    unit: "€/m²",
    id: "BKI-06f3dfef-0fb1-454b-9059-9d20700bfe65",
  },
  {
    key: "flatRoof",
    label: "Flachdach",
    unit: "€/m²",
    id: "BKI-7eb499ec-101a-4ec7-8a0e-68705887c6bf",
  },
  {
    key: "pitchedRoofFromAbove",
    label: "Steildach von oben",
    unit: "€/m²",
    id: "BKI-d93c2d5a-67b8-4126-99b2-3b948c174a7c",
  },
  {
    key: "pitchedRoofFromBelow",
    label: "Steildach von unten",
    unit: "€/m²",
    id: "BKI-526e1e10-031f-413e-a8cd-f38823570704",
  },
  {
    key: "entranceDoor",
    label: "Hauseingangstür",
    unit: "€/Stück",
    id: "BKI-8af83af1-c0e2-42b9-bea8-2518a0b65903",
  },
  {
    key: "windows",
    label: "Außenfenster",
    unit: "€/m²",
    id: "BKI-197dddeb-f095-49f8-a07c-224b25fc5a07",
  },
  {
    key: "roofWindows",
    label: "Dachfenster",
    unit: "€/m²",
    id: "BKI-ef10f484-cb9e-467a-96ca-a234d09b5b36",
  },
  {
    key: "facadeScaffolding",
    label: "Fassadengerüst",
    unit: "€/m²",
    id: "BKI-640443ea-619e-42f1-86d0-401ae30c1a42",
  },
] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function parseRenovationCosts(text: string): DETCostsConfig {
  let input: unknown;
  try {
    input = JSON.parse(text);
  } catch {
    throw new Error("Die Datei enthält kein gültiges JSON.");
  }
  if (!isRecord(input) || !Array.isArray(input.measures)) {
    throw new Error(
      "Die JSON-Datei muss eine Maßnahmenliste (measures) enthalten.",
    );
  }

  const costs: Record<string, unknown> = {
    baseConstructionPriceIndex: input.constructionPriceIndex,
    currentConstructionPriceIndex: input.constructionPriceIndex,
    source: input.source,
    date: input.exportDate,
  };
  for (const field of RENOVATION_COST_FIELDS) {
    const matches = input.measures.filter(
      (measure: unknown) => isRecord(measure) && measure.id === field.id,
    );
    if (matches.length === 0) {
      throw new Error(`Die Maßnahme „${field.label}“ (${field.id}) fehlt.`);
    }
    if (matches.length > 1) {
      throw new Error(
        `Die Maßnahme „${field.label}“ (${field.id}) ist mehrfach vorhanden.`,
      );
    }
    costs[field.key] = (matches[0] as Record<string, unknown>).netUnitCost;
  }

  const result = DETCostsConfigSchema.safeParse(costs);
  if (!result.success) {
    const field = result.error.issues[0]?.path[0];
    if (field === "source") {
      throw new Error(
        "Die Quelle (source) fehlt oder ist kein verwendbarer Text.",
      );
    }
    if (field === "date") {
      throw new Error(
        "Das Exportdatum (exportDate) muss ein gültiges Datum im Format JJJJ-MM-TT sein.",
      );
    }
    const label = RENOVATION_COST_FIELDS.find(
      (entry) => entry.key === field,
    )?.label;
    throw new Error(
      label
        ? `Der Nettopreis (netUnitCost) für „${label}“ muss eine endliche Zahl größer als null sein.`
        : "Der Baupreisindex (constructionPriceIndex) muss eine endliche Zahl größer als null sein.",
    );
  }
  return result.data;
}
