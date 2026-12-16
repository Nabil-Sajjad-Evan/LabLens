import { describe, expect, it } from "vitest";
import {
  getStatus,
  markerPosition,
  type LabResult,
} from "@/lib/sample-data";

const baseResult: LabResult = {
  id: "hb",
  name: "Haemoglobin",
  value: 14.5,
  unit: "g/dl",
  normalLow: 13.0,
  normalHigh: 17.0,
};

describe("getStatus", () => {
  it("returns normal when value is inside normal levels", () => {
    expect(getStatus(baseResult)).toBe("normal");
  });

  it("treats exact normalLow and normalHigh boundaries as normal", () => {
    expect(getStatus({ ...baseResult, value: 13.0 })).toBe("normal");
    expect(getStatus({ ...baseResult, value: 17.0 })).toBe("normal");
  });

  it("returns low when value is below normalLow", () => {
    expect(getStatus({ ...baseResult, value: 12.9 })).toBe("low");
  });

  it("returns high when value is above normalHigh", () => {
    expect(getStatus({ ...baseResult, value: 17.1 })).toBe("high");
  });

  it("returns null when value is missing", () => {
    expect(getStatus({ ...baseResult, value: null })).toBeNull();
  });

  it("returns urgent when platelets are below criticalLow (20000)", () => {
    const platelets: LabResult = {
      id: "plt",
      name: "Platelet count",
      value: 18000,
      unit: "/Cmm",
      normalLow: 150000,
      normalHigh: 450000,
      criticalLow: 20000,
    };
    expect(getStatus(platelets)).toBe("urgent");
    expect(getStatus({ ...platelets, value: 20000 })).toBe("low");
  });

  it("returns urgent when value exceeds criticalHigh", () => {
    expect(
      getStatus({ ...baseResult, value: 25, criticalHigh: 22 })
    ).toBe("urgent");
  });
});

describe("markerPosition", () => {
  it("returns 50 when value is missing", () => {
    expect(markerPosition({ ...baseResult, value: null })).toBe(50);
  });

  it("maps normalLow to 25, midpoint to 50, and normalHigh to 75", () => {
    expect(markerPosition({ ...baseResult, value: 13.0 })).toBe(25);
    expect(markerPosition({ ...baseResult, value: 15.0 })).toBe(50);
    expect(markerPosition({ ...baseResult, value: 17.0 })).toBe(75);
  });

  it("clamps extreme values between 3 and 97", () => {
    expect(markerPosition({ ...baseResult, value: 0 })).toBe(3);
    expect(markerPosition({ ...baseResult, value: 100 })).toBe(97);
  });
});
