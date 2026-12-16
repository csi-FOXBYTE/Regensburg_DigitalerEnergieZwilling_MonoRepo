import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseRenovationCosts } from "../src/lib/renovationCosts.ts";
import { expectedCosts, syntheticExport, syntheticMeasures } from "./renovationCosts.fixture.ts";

const parse = (data: unknown) => parseRenovationCosts(JSON.stringify(data));

describe("renovation cost import", () => {
  it("maps IDs regardless of title/order and ignores elements, unknown measures and regional factor", () => {
    const data = syntheticExport();
    data.measures.reverse();
    data.measures.push({ id: "unknown", netUnitCost: -1, title: "Außenwand WDVS", elements: [] });
    assert.deepEqual(parse(data), expectedCosts);
  });

  it("copies the root index into both indices unchanged on every import", () => {
    const data = syntheticExport();
    data.constructionPriceIndex = 123.456;
    const result = parse(data);
    assert.equal(result.baseConstructionPriceIndex, 123.456);
    assert.equal(result.currentConstructionPriceIndex, 123.456);
    assert.equal(result.date, "2026-03-04");
  });

  it("rejects malformed JSON and required structure with descriptive German errors", () => {
    assert.throws(() => parseRenovationCosts("{broken"), /kein gültiges JSON/);
    for (const data of [null, [], 42, "text", {}, { measures: null }, { measures: {} }]) {
      assert.throws(() => parse(data), /Maßnahmenliste/);
    }
  });

  for (const [id] of syntheticMeasures) {
    it(`rejects missing and duplicate expected ID ${id}`, () => {
      const missing = syntheticExport();
      missing.measures = missing.measures.filter((measure) => measure.id !== id);
      assert.throws(() => parse(missing), (error) =>
        error instanceof Error && error.message.includes(id) && error.message.includes("fehlt"));
      const duplicate = syntheticExport();
      duplicate.measures.push(duplicate.measures.find((measure) => measure.id === id)!);
      assert.throws(() => parse(duplicate), (error) =>
        error instanceof Error && error.message.includes(id) && error.message.includes("mehrfach"));
    });

    it(`validates the measure-level number for ${id} without falling back to elements`, () => {
      for (const value of [undefined, null, 0, -0.5, "1.25", true, NaN, Infinity]) {
        const data = syntheticExport();
        Object.assign(data.measures.find((measure) => measure.id === id)!, { netUnitCost: value });
        assert.throws(() => parse(data), /Nettopreis.*endliche Zahl größer als null/);
      }
    });
  }

  it("rejects unusable root index, source and export date", () => {
    for (const constructionPriceIndex of [undefined, null, 0, -1, "1", true]) {
      assert.throws(() => parse({ ...syntheticExport(), constructionPriceIndex }), /Baupreisindex/);
    }
    // JSON can encode overflow even though NaN/Infinity are not literal JSON numbers.
    assert.throws(() => parseRenovationCosts(JSON.stringify(syntheticExport()).replace('"constructionPriceIndex":0.75', '"constructionPriceIndex":1e999')), /Baupreisindex/);
    for (const source of [undefined, null, "", " \t", 7, {}]) {
      assert.throws(() => parse({ ...syntheticExport(), source }), /Quelle.*source/);
    }
    for (const exportDate of [undefined, null, "", "2026-02-30", "04.03.2026"]) {
      assert.throws(() => parse({ ...syntheticExport(), exportDate }), /Exportdatum.*exportDate/);
    }
  });

  it("accepts corrected data after a failure without mutating input data", () => {
    const data = syntheticExport();
    const before = structuredClone(data);
    assert.throws(() => parse({ ...data, source: "" }));
    assert.deepEqual(parse(data), expectedCosts);
    assert.deepEqual(data, before);
  });
});
