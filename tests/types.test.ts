import { describe, expect, it } from "vitest";
import { toLabResult, type SavedResult } from "@/lib/types";

const baseSaved: SavedResult = {
  id: "res-1",
  name: "Hb",
  matchKey: "haemoglobin",
  value: 11.8,
  unit: "g/dl",
  normalLow: 13.0,
  normalHigh: 17.0,
};

describe("toLabResult", () => {
  it("returns null when normalLow or normalHigh is missing", () => {
    expect(toLabResult({ ...baseSaved, normalLow: null })).toBeNull();
    expect(toLabResult({ ...baseSaved, normalHigh: null })).toBeNull();
    expect(
      toLabResult({ ...baseSaved, normalLow: null, normalHigh: null })
    ).toBeNull();
  });

  it("maps a saved result with normal levels (including null value)", () => {
    expect(toLabResult(baseSaved)).toEqual({
      id: "res-1",
      name: "Hb",
      value: 11.8,
      unit: "g/dl",
      normalLow: 13.0,
      normalHigh: 17.0,
    });

    expect(toLabResult({ ...baseSaved, value: null })).toEqual({
      id: "res-1",
      name: "Hb",
      value: null,
      unit: "g/dl",
      normalLow: 13.0,
      normalHigh: 17.0,
    });
  });

  it("adds criticalLow 20000 for platelets", () => {
    const platelets = toLabResult({
      ...baseSaved,
      id: "res-plt",
      name: "Platelet count",
      matchKey: "platelets",
      value: 18000,
      unit: "/Cmm",
      normalLow: 150000,
      normalHigh: 450000,
    });

    expect(platelets?.criticalLow).toBe(20000);
  });
});
