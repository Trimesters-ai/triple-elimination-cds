import { describe, expect, it } from "vitest";

import { birthDoseForNewborn, birthDoseSafetyLines, recordedMaternalHbsAg } from "./newborn-hbv";

describe("newborn hepatitis B birth dose", () => {
  it("does not guess when birth weight or maternal HBsAg is blank", () => {
    expect(birthDoseForNewborn(null, "unknown")).toBeNull();
    expect(birthDoseForNewborn(1500, null)).toBeNull();
    expect(birthDoseForNewborn(null, null)).toBeNull();
    expect(recordedMaternalHbsAg({})).toBeNull();
    expect(recordedMaternalHbsAg({ hbsag: "missing" })).toBeNull();
    expect(recordedMaternalHbsAg({ hbsag: "negative" })).toBeNull();
  });

  it("uses a recorded positive or completed negative result and leaves unknown for an explicit choice", () => {
    expect(recordedMaternalHbsAg({ hbsag: "positive" })).toBe("positive");
    expect(recordedMaternalHbsAg({ "admit-result": "positive" })).toBe("positive");
    expect(recordedMaternalHbsAg({ hbsag: "negative", admission: "no" })).toBe("negative");
    expect(recordedMaternalHbsAg({ hbsag: "negative", "admit-result": "negative" })).toBe("negative");
  });

  it("shows the 12-hour HBIG plus vaccine rule for an infant under 2,000 g when HBsAg is unknown", () => {
    const plan = birthDoseForNewborn(1500, "unknown");
    if (!plan) throw new Error("expected a birth-dose plan");
    expect(plan.birthWeightBand).toBe("under-2000-g");
    expect(plan.hbig).toBe("within-12-hours");
    expect(plan.vaccineDeadlineHours).toBe(12);
    expect(plan.birthDoseCountsTowardSeries).toBe(false);
    const lines = birthDoseSafetyLines(plan);
    expect(lines).toContain("Give hepatitis B vaccine and HBIG within 12 hours of birth.");
    expect(lines).toContain("This birth dose does not count toward the 3-dose primary series.");
    expect(lines).toContain("Pediatric single-antigen hepatitis B vaccine 0.5 mL intramuscularly.");
    expect(lines).toContain("Do not use an adult 1.0 mL formulation or a combination vaccine before 6 weeks of age.");
    expect(lines.some((line) => line.includes("Maternal tenofovir does not replace"))).toBe(true);
  });
});
