import Decimal from "decimal.js";
import { describe, expect, it } from "vitest";

import { evaluateMaternalHbv, maternalSteps, planBirthDose } from "@/lib/engines/hbv";

const statuses = ["positive", "negative", "unknown"] as const;

describe("HBV birth dose under 2,000 g", () => {
  it.each(statuses)("plans %s maternal HBsAg below and above 2,000 g", (hbsag) => {
    const under = planBirthDose({ weightGrams: "1999.9", hbsag });
    const boundary = planBirthDose({ weightGrams: "2000", hbsag });
    const above = planBirthDose({ weightGrams: "2000.1", hbsag });
    if (!under.ok || !boundary.ok || !above.ok) throw new Error("expected birth-dose plans");

    expect(under.state).toBe(`under-${hbsag}`);
    expect(under.birthWeightBand).toBe("under-2000-g");
    expect(boundary.state).toBe(`at-least-${hbsag}`);
    expect(boundary.birthWeightBand).toBe("at-or-above-2000-g");
    expect(above.birthWeightBand).toBe("at-or-above-2000-g");
    expect(under.birthProduct).toBe("single-antigen");
    expect(under.combinationScheduleNotSelected).toBe(true);
    expect(under.finalDoseMinimumAgeWeeks).toBe(24);
    expect(under.prescribes).toBe(false);
    expect(under.pediatricSingleAntigenVolumeMl).toBe("0.5");
    expect(under.hbigVolumeMl).toBe("0.5");
    expect(under.separateAnatomicThighs).toBe(true);
    expect(under.adult1MlFormulationRejected).toBe(true);
    expect(under.combinationVaccineBeforeAgeWeeks).toBe(6);
    expect(under.maternalTdfReplacesNewbornImmunoprophylaxis).toBe(false);

    if (hbsag === "negative") {
      expect(under.vaccineAtBirth).toBe(false);
      expect(under.deferredFirstDose).toBe("hospital-discharge-or-age-1-month");
      expect(under.hbig).toBe("not-indicated");
      expect(under.birthDoseCountsTowardSeries).toBe(true);
      expect(under.singleAntigenDoses).toBe(3);
      expect(under.serology).toBe("not-indicated-for-negative-mother");
      expect(boundary.vaccineAtBirth).toBe(true);
      expect(boundary.vaccineDeadlineHours).toBe(24);
      expect(boundary.hbig).toBe("not-indicated");
      expect(boundary.birthDoseCountsTowardSeries).toBe(true);
      return;
    }

    expect(under.vaccineAtBirth).toBe(true);
    expect(under.vaccineDeadlineHours).toBe(12);
    expect(under.hbig).toBe("within-12-hours");
    expect(under.birthDoseCountsTowardSeries).toBe(false);
    expect(under.singleAntigenDoses).toBe(4);
    expect(under.serology).toBe("hbsag-and-anti-hbs-at-9-to-12-months");

    if (hbsag === "positive") {
      expect(boundary.hbig).toBe("within-12-hours");
      expect(boundary.hbigDeadlineAgeDays).toBeNull();
    } else {
      expect(boundary.hbig).toBe("if-mother-positive-by-day-7");
      expect(boundary.hbigDeadlineAgeDays).toBe(7);
      expect(boundary.vaccineDeadlineHours).toBe(12);
    }
    expect(boundary.birthDoseCountsTowardSeries).toBe(true);
    expect(boundary.singleAntigenDoses).toBe(3);
  });

  it("treats a decimal sum of 2,000 g as the standard band and rejects a numeric weight", () => {
    const exact = planBirthDose({
      weightGrams: new Decimal("1999.8").plus("0.2").toString(),
      hbsag: "positive",
    });
    const padded = planBirthDose({ weightGrams: "2000.000", hbsag: "unknown" });
    const numeric = planBirthDose({ weightGrams: 2000, hbsag: "positive" });
    if (!exact.ok || !padded.ok) throw new Error("expected birth-dose plans");
    expect(exact.birthWeightBand).toBe("at-or-above-2000-g");
    expect(padded.state).toBe("at-least-unknown");
    expect(numeric.ok).toBe(false);
  });
});

describe("maternal HBV", () => {
  const base = {
    hbsag: "positive" as const,
    gestationalAgeWeeks: "20" as string | null,
    atBirth: false,
    admission: null,
    admissionResult: null,
    dna: { iuPerMl: "200000" } as const,
    hbeag: null,
  };

  function maternal(overrides: Record<string, unknown>) {
    const result = evaluateMaternalHbv({ ...base, ...overrides });
    if (!result.ok) throw new Error(result.issues.join("; "));
    return result;
  }

  it("walks every maternal step", () => {
    const steps = [
      maternal({ hbsag: "missing", dna: null, gestationalAgeWeeks: null }).step,
      maternal({ hbsag: "negative", dna: null, gestationalAgeWeeks: null }).step,
      maternal({ hbsag: "negative", dna: null, gestationalAgeWeeks: null, admission: "no" }).step,
      maternal({ hbsag: "negative", dna: null, gestationalAgeWeeks: null, admission: "before-admission" }).step,
      maternal({ hbsag: "negative", dna: null, gestationalAgeWeeks: null, admission: "this-birth" }).step,
      maternal({ dna: "missing", gestationalAgeWeeks: null }).step,
      maternal({ dna: "missing", gestationalAgeWeeks: "25.9" }).step,
      maternal({ dna: "missing", gestationalAgeWeeks: "26" }).step,
      maternal({ dna: "unavailable" }).step,
      maternal({ dna: "unavailable", hbeag: "negative" }).step,
      maternal({ dna: { iuPerMl: "199999.999" } }).step,
      maternal({ gestationalAgeWeeks: "13.9" }).step,
      maternal({ gestationalAgeWeeks: "14" }).step,
      maternal({ gestationalAgeWeeks: "27.9" }).step,
      maternal({ gestationalAgeWeeks: "28" }).step,
      maternal({ gestationalAgeWeeks: "30", atBirth: true }).step,
    ];

    expect(steps).toEqual([
      "hbsag-due",
      "needs-admission",
      "screen-complete",
      "admit-later",
      "needs-admission-result",
      "needs-gestational-age",
      "dna-later",
      "dna-due",
      "needs-hbeag",
      "no-proxy",
      "dna-below",
      "later-tx",
      "two-clocks",
      "two-clocks",
      "tx-from-28",
      "tx-birth",
    ]);
    expect(new Set([...steps, ...maternalSteps]).size).toBe(maternalSteps.length);
  });

  it("uses the inclusive 200,000 IU/mL line and does not let a negative HBeAg stand in for DNA", () => {
    const onLine = maternal({});
    const below = maternal({ dna: { iuPerMl: "199999.999" } });
    const proxy = maternal({ dna: "unavailable", hbeag: "negative" });
    const neither = maternal({ dna: "unavailable", hbeag: "unavailable", gestationalAgeWeeks: "20" });
    const joined = maternal({
      hbsag: "negative",
      admission: "this-birth",
      admissionResult: "positive",
      dna: { iuPerMl: "200000.1" },
      gestationalAgeWeeks: "32",
    });

    expect(onLine.eligible).toBe(true);
    expect(onLine.eligibilityReason).toBe("dna-at-or-past-200000");
    expect(onLine.step).toBe("two-clocks");
    expect(onLine.selectedClock).toBeNull();
    expect(onLine.clocks).toEqual(["who-second-trimester", "cdc-smfm-28-to-32-weeks"]);
    expect(onLine.productChoice).toBeNull();
    expect(below.eligible).toBe(false);
    expect(below.step).toBe("dna-below");
    expect(proxy.step).toBe("no-proxy");
    expect(proxy.eligible).toBe(false);
    expect(neither.conditional).toBe(true);
    expect(neither.eligibilityReason).toBe("neither-dna-nor-hbeag");
    expect(joined.step).toBe("tx-from-28");
  });

  it("stops named tenofovir disoproxil fumarate at birth and does not start from a low DNA result", () => {
    const birth = maternal({ atBirth: true, gestationalAgeWeeks: "39" });
    const lowAtBirth = maternal({ atBirth: true, dna: { iuPerMl: "1000" }, gestationalAgeWeeks: "39" });
    expect(birth.step).toBe("tx-birth");
    expect(birth.stopProduct).toBe("tenofovir-disoproxil-fumarate");
    expect(birth.postpartumAltWatch).toBe(true);
    expect(birth.doesNotChooseTafVersusTdf).toBe(true);
    expect(lowAtBirth.step).toBe("dna-below");
    expect(lowAtBirth.stopProduct).toBeNull();
  });
});
