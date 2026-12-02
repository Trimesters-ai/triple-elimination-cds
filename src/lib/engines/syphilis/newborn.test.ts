import { describe, expect, it } from "vitest";

import { bicillinCrInadequateStatement } from "./course";
import {
  adultCapUnits,
  aqueousRouteLock,
  cappedUnitsPerDose,
  intramuscularRouteLock,
  newbornPenicillinPlan,
  singleDoseBenzathineWarning,
  unitsPerKgPerDose,
  weightKgFromGrams,
} from "./newborn";

describe("newborn penicillin regimens", () => {
  it("calculates 50,000 units/kg/dose for every regimen at 3.20 kg", () => {
    const plan = newbornPenicillinPlan(weightKgFromGrams("3200"));
    expect(plan.weightKg).toBe("3.2");
    expect(plan.unitsPerKgPerDose).toBe(unitsPerKgPerDose);
    expect(plan.unitsPerDose).toBe("160000");
    expect(plan.cappedAtAdultMax).toBe(false);
    expect(plan.tenDay.aqueous.unitsPerDose).toBe("160000");
    expect(plan.tenDay.procaine.unitsPerDose).toBe("160000");
    expect(plan.singleDose.benzathine.unitsPerDose).toBe("160000");
    expect(plan.tenDay.aqueous.routeLock).toBe(aqueousRouteLock);
    expect(plan.tenDay.procaine.routeLock).toBe(intramuscularRouteLock);
    expect(plan.singleDose.benzathine.routeLock).toBe(intramuscularRouteLock);
    expect(plan.singleDose.benzathine.product).toBe("Bicillin L-A");
    expect(plan.singleDose.warning).toContain("Bicillin C-R");
    expect(plan.singleDose.warning).toBe(singleDoseBenzathineWarning);
    expect(plan.prescribes).toBe(false);
  });

  it("keeps 48 kg at the 2.4 million unit cap and caps every heavier per-dose amount", () => {
    const atCap = cappedUnitsPerDose("48");
    const over = newbornPenicillinPlan("50");
    const justOver = cappedUnitsPerDose("48.0001");

    expect(atCap).toEqual({ unitsPerDose: adultCapUnits, cappedAtAdultMax: false });
    expect(adultCapUnits).toBe("2400000");
    expect(justOver).toEqual({ unitsPerDose: "2400000", cappedAtAdultMax: true });
    expect(over.unitsPerDose).toBe("2400000");
    expect(over.cappedAtAdultMax).toBe(true);
    expect(over.tenDay.aqueous.unitsPerDose).toBe("2400000");
    expect(over.tenDay.procaine.unitsPerDose).toBe("2400000");
    expect(over.singleDose.benzathine.unitsPerDose).toBe("2400000");
    expect(over.singleDose.benzathine.schedule).toBe("single dose");
    expect(over.tenDay.procaine.schedule).toBe("once daily for 10 days");
  });

  it("names Bicillin C-R as inadequate maternal treatment", () => {
    expect(bicillinCrInadequateStatement).toBe("Inadvertent Bicillin C-R is inadequate maternal treatment.");
    expect(singleDoseBenzathineWarning).toContain("10-day course is preferred");
  });
});
