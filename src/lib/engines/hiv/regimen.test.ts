import { describe, expect, it } from "vitest";

import {
  dolutegravirDose,
  evaluateHiv,
  lamivudineDose,
  neonatalArvSafety,
  nevirapineDose,
  preferredMaternalArt,
  presumptiveAnchor,
  zidovudineDose,
} from "@/lib/engines/hiv";
import type { HivCase } from "@/lib/engines/hiv/schema";

function infant(overrides: Partial<HivCase> = {}): HivCase {
  return {
    maxRnaFrom20Weeks: "40",
    maxRnaLast4Weeks: "40",
    presumedViremiaLast4Weeks: false,
    earlyInfection: false,
    unconfirmedPositive: false,
    supplementalResult: "not-applicable",
    hivType: "hiv-1",
    gestationalAgeWeeks: "38",
    birthWeightKg: "3.2",
    currentWeightKg: "3.2",
    postnatalAgeDays: "0",
    route: "oral",
    birthNat: "not-done",
    breastfeeding: false,
    ...overrides,
  };
}

function plan(overrides: Partial<HivCase> = {}) {
  const result = evaluateHiv(infant(overrides));
  if (!result.ok) throw new Error(result.issues.join("; "));
  return result;
}

describe("neonatal antiretroviral safety label", () => {
  it("keeps postnatal birth-weight dosing separate from maternal intrapartum zidovudine", () => {
    expect(neonatalArvSafety.basis).toBe("infant-birth-weight");
    expect(neonatalArvSafety.startWithinHoursOfBirth).toBe(6);
    expect(neonatalArvSafety.distinctFromMaternalIntrapartumContinuousIvZdv).toBe(true);
    expect(neonatalArvSafety.label).toContain("within 6 hours of birth");
    expect(neonatalArvSafety.label).toContain("intrapartum continuous intravenous zidovudine");
  });
});

describe("HIV scenarios", () => {
  it("selects 2 weeks of zidovudine when RNA stays under 50 from 20 weeks", () => {
    const result = plan();
    expect(result.state).toBe("low");
    expect(result.scenario).toBe("low");
    expect(result.selected).toBe("zidovudine-2-weeks");
    expect(result.zdvWeeks).toBe(2);
    expect(result.anchor).toBeNull();
    expect(result.birthNatNeeded).toBe("not-necessary");
    expect(result.consultDuration).toBe(false);
    expect(result.maternalGaBanded).toBe(false);
    expect(result.gaBanded).toBe(true);
    expect(result.startWithinHoursOfBirth).toBe(6);
    const zdv = result.zdv;
    if (zdv === null || zdv.listed === false) throw new Error("expected a zidovudine dose");
    expect(zdv.oralMgPerKg).toBe("4");
    expect(zdv.mgPerDose).toBe("12.8");
    expect(zdv.weightBand).toEqual({ volumeMl: "1.5", concentrationMgPerMl: "10" });
  });

  it("asks for a birth NAT when low-risk breastfeeding is planned", () => {
    expect(plan({ breastfeeding: true }).birthNatNeeded).toBe("at-birth");
    expect(plan({ breastfeeding: true }).extendedBreastfeedingProphylaxis).toBe("not-selected");
  });

  it("treats 50 copies/mL in the last 4 weeks, including presumed viremia, as high risk", () => {
    const documented = plan({ maxRnaLast4Weeks: "50", maxRnaFrom20Weeks: "50" });
    const presumed = plan({
      maxRnaFrom20Weeks: null,
      maxRnaLast4Weeks: null,
      presumedViremiaLast4Weeks: true,
    });
    expect(documented.state).toBe("high");
    expect(presumed.state).toBe("high");
    expect(documented.selected).toBe("presumptive-therapy");
    expect(documented.zdvWeeks).toBe(6);
    expect(documented.companionWeeks).toEqual({ min: 2, max: 6, consensus: false });
    expect(documented.ifCompanionShorterThan6WeeksAndBirthNatNegative).toBe("continue-zidovudine-to-6-weeks");
    expect(documented.consultDuration).toBe(true);
    expect(documented.anchor?.drug).toBe("dtg");
    expect(documented.ftcAlternative).toBe("named-not-dosed");
  });

  it("keeps the 6-week zidovudine backbone when the birth NAT is already negative", () => {
    const result = plan({ maxRnaLast4Weeks: "80", maxRnaFrom20Weeks: "80", birthNat: "negative" });
    expect(result.zdvWeeks).toBe(6);
    expect(result.companionWeeks?.max).toBe(6);
    expect(result.birthNatNeeded).toBe("negative");
  });

  it("does not turn a positive birth NAT into a prophylaxis duration", () => {
    const result = plan({ maxRnaLast4Weeks: "80", maxRnaFrom20Weeks: "80", birthNat: "positive" });
    expect(result.state).toBe("high");
    expect(result.action).toBe("birth-nat-positive-treat");
    expect(result.zdv).toBeNull();
    expect(result.selected).toBeNull();
    expect(result.consultRegimen).toBe(true);
  });

  it("leaves both low-to-moderate options open", () => {
    const result = plan({ maxRnaFrom20Weeks: "100", maxRnaLast4Weeks: "40" });
    expect(result.state).toBe("low-to-moderate");
    expect(result.selected).toBeNull();
    expect(result.optionIds).toEqual(["presumptive-then-zidovudine", "zidovudine-alone"]);
  });

  it("does not invent a scenario when the RNA clocks conflict or are missing", () => {
    expect(plan({ maxRnaFrom20Weeks: "40", maxRnaLast4Weeks: "100" }).state).toBe("conflict");
    expect(plan({ maxRnaFrom20Weeks: "40", maxRnaLast4Weeks: "40", presumedViremiaLast4Weeks: true }).state).toBe(
      "conflict",
    );
    expect(plan({ maxRnaFrom20Weeks: null, maxRnaLast4Weeks: "40" }).state).toBe("insufficient");
    expect(plan({ maxRnaFrom20Weeks: "100", maxRnaLast4Weeks: null }).state).toBe("insufficient");
    expect(plan({ maxRnaFrom20Weeks: "49.999", maxRnaLast4Weeks: "49.999" }).scenario).toBe("low");
  });

  it("maps an unconfirmed test, a confirmed new diagnosis, and a negative supplemental result", () => {
    const pending = plan({
      unconfirmedPositive: true,
      supplementalResult: "pending",
      maxRnaFrom20Weeks: null,
      maxRnaLast4Weeks: null,
    });
    const confirmed = plan({
      unconfirmedPositive: true,
      supplementalResult: "positive",
      maxRnaFrom20Weeks: null,
      maxRnaLast4Weeks: null,
    });
    const cleared = plan({
      unconfirmedPositive: true,
      supplementalResult: "negative",
      maxRnaFrom20Weeks: null,
      maxRnaLast4Weeks: null,
    });
    const clearedButNatPositive = plan({
      unconfirmedPositive: true,
      supplementalResult: "negative",
      maxRnaFrom20Weeks: null,
      maxRnaLast4Weeks: null,
      birthNat: "positive",
    });
    expect(pending.state).toBe("unconfirmed");
    expect(pending.selected).toBe("presumptive-therapy");
    expect(confirmed.state).toBe("high");
    expect(cleared.action).toBe("discontinue");
    expect(cleared.zdv).toBeNull();
    expect(clearedButNatPositive.state).toBe("conflict");
  });

  it("keeps the early-infection panel split on the low row and follows viremia when it is recent", () => {
    const earlyLow = plan({ earlyInfection: true });
    const earlyHigh = plan({ earlyInfection: true, maxRnaFrom20Weeks: "80", maxRnaLast4Weeks: "80" });
    const earlyMiddle = plan({ earlyInfection: true, maxRnaFrom20Weeks: "80", maxRnaLast4Weeks: "20" });
    expect(earlyLow.selected).toBeNull();
    expect(earlyLow.optionIds).toEqual(["zidovudine-2-weeks", "presumptive-therapy"]);
    expect(earlyLow.earlyPanelSplit).toBe(true);
    expect(earlyHigh.state).toBe("high");
    expect(earlyHigh.earlyPanelSplit).toBe(false);
    expect(earlyHigh.selected).toBe("presumptive-therapy");
    expect(earlyMiddle.state).toBe("low-to-moderate");
    expect(earlyMiddle.selected).toBeNull();
  });
});

describe("GA-banded infant regimen", () => {
  it.each([
    ["35", "0", "4", "ga-ge-35"],
    ["34.999", "0", "2", "ga-30-to-35-before-2-weeks"],
    ["34.999", "13", "2", "ga-30-to-35-before-2-weeks"],
    ["34.999", "14", "3", "ga-30-to-35-from-2-weeks"],
    ["30", "0", "2", "ga-30-to-35-before-2-weeks"],
    ["30", "42", "3", "ga-30-to-35-from-2-weeks"],
    ["29.999", "0", "2", "ga-lt-30-before-4-weeks"],
    ["29.999", "27", "2", "ga-lt-30-before-4-weeks"],
    ["29.999", "28", "3", "ga-lt-30-from-4-weeks"],
    ["22", "42", "3", "ga-lt-30-from-4-weeks"],
  ] as const)("zidovudine at %s weeks on day %s is %s mg/kg (%s)", (ga, day, mg, band) => {
    const dose = zidovudineDose({
      gestationalAgeWeeks: ga,
      weightKg: "2.5",
      postnatalAgeDays: day,
      route: "oral",
    });
    if (!dose.listed) throw new Error("expected a listed dose");
    expect(dose.oralMgPerKg).toBe(mg);
    expect(dose.bandId).toBe(band);
    expect(dose.mgPerDose).toBe(String(2.5 * Number(mg)));
  });

  it("uses 75% of the oral zidovudine dose intravenously and stops the syrup band at 4 weeks", () => {
    const intravenous = zidovudineDose({
      gestationalAgeWeeks: "35",
      weightKg: "3.2",
      postnatalAgeDays: "0",
      route: "intravenous",
    });
    const day27 = zidovudineDose({
      gestationalAgeWeeks: "38",
      weightKg: "3.2",
      postnatalAgeDays: "27",
      route: "oral",
    });
    const day28 = zidovudineDose({
      gestationalAgeWeeks: "38",
      weightKg: "3.2",
      postnatalAgeDays: "28",
      route: "oral",
    });
    const tooLate = zidovudineDose({
      gestationalAgeWeeks: "38",
      weightKg: "3.2",
      postnatalAgeDays: "43",
      route: "oral",
    });
    if (!intravenous.listed || !day27.listed || !day28.listed) throw new Error("expected listed doses");
    expect(intravenous.administeredMgPerKg).toBe("3");
    expect(intravenous.mgPerDose).toBe("9.6");
    expect(intravenous.weightBand).toBeNull();
    expect(day27.weightBand?.volumeMl).toBe("1.5");
    expect(day28.oralMgPerKg).toBe("4");
    expect(day28.weightBand).toBeNull();
    expect(tooLate.listed).toBe(false);
  });

  it.each([
    ["2", "1"],
    ["2.999", "1"],
    ["3", "1.5"],
    ["3.999", "1.5"],
    ["4", "2"],
    ["4.999", "2"],
  ] as const)("syrup band %s kg is %s mL", (weight, volume) => {
    const dose = zidovudineDose({
      gestationalAgeWeeks: "39",
      weightKg: weight,
      postnatalAgeDays: "0",
      route: "oral",
    });
    if (!dose.listed) throw new Error("expected a listed dose");
    expect(dose.weightBand?.volumeMl).toBe(volume);
  });

  it("does not assign the simplified syrup band outside 2 to under 5 kg", () => {
    for (const weight of ["1.999", "5"]) {
      const dose = zidovudineDose({
        gestationalAgeWeeks: "39",
        weightKg: weight,
        postnatalAgeDays: "0",
        route: "oral",
      });
      if (!dose.listed) throw new Error("expected a listed dose");
      expect(dose.weightBand).toBeNull();
    }
  });

  it.each([
    ["37", "0", "dtg-before-2-weeks", "5", 48],
    ["37", "13", "dtg-before-2-weeks", "5", 48],
    ["37", "14", "dtg-2-to-4-weeks", "5", 24],
    ["37", "27", "dtg-2-to-4-weeks", "5", 24],
  ] as const)("dolutegravir day %s is %s mg every %s hours", (ga, day, band, mg, hours) => {
    const dose = dolutegravirDose({
      gestationalAgeWeeks: ga,
      birthWeightKg: "2",
      currentWeightKg: "2.4",
      postnatalAgeDays: day,
    });
    if (!dose.listed) throw new Error("expected a listed dose");
    expect(dose.bandId).toBe(band);
    expect(dose.milligrams).toBe(mg);
    expect(dose.intervalHours).toBe(hours);
  });

  it("bands dolutegravir by current weight from 4 weeks and stops at 10 kg", () => {
    const under = dolutegravirDose({
      gestationalAgeWeeks: "37",
      birthWeightKg: "2.5",
      currentWeightKg: "5.999",
      postnatalAgeDays: "28",
    });
    const six = dolutegravirDose({
      gestationalAgeWeeks: "37",
      birthWeightKg: "2.5",
      currentWeightKg: "6",
      postnatalAgeDays: "28",
    });
    const top = dolutegravirDose({
      gestationalAgeWeeks: "37",
      birthWeightKg: "2.5",
      currentWeightKg: "9.999",
      postnatalAgeDays: "42",
    });
    const unlisted = dolutegravirDose({
      gestationalAgeWeeks: "37",
      birthWeightKg: "2.5",
      currentWeightKg: "10",
      postnatalAgeDays: "28",
    });
    if (!under.listed || !six.listed || !top.listed) throw new Error("expected listed doses");
    expect(under.milligrams).toBe("5");
    expect(six.milligrams).toBe("15");
    expect(top.milligrams).toBe("15");
    expect(unlisted.listed).toBe(false);
  });

  it("selects dolutegravir at 37 weeks and at least 2 kg, otherwise nevirapine until 32 weeks", () => {
    expect(
      presumptiveAnchor({
        gestationalAgeWeeks: "37",
        birthWeightKg: "2",
        currentWeightKg: "2",
        postnatalAgeDays: "0",
        hivType: "hiv-1",
      }).drug,
    ).toBe("dtg");
    expect(
      presumptiveAnchor({
        gestationalAgeWeeks: "37",
        birthWeightKg: "1.999",
        currentWeightKg: "1.999",
        postnatalAgeDays: "0",
        hivType: "hiv-1",
      }).drug,
    ).toBe("nvp");
    expect(
      presumptiveAnchor({
        gestationalAgeWeeks: "36.9",
        birthWeightKg: "3",
        currentWeightKg: "3",
        postnatalAgeDays: "0",
        hivType: "hiv-1",
      }).drug,
    ).toBe("nvp");
    const below = presumptiveAnchor({
      gestationalAgeWeeks: "31.9",
      birthWeightKg: "1.5",
      currentWeightKg: "1.5",
      postnatalAgeDays: "0",
      hivType: "hiv-1",
    });
    expect(below).toEqual({ drug: "not-listed", reason: "below-32-weeks" });
    const pretermHiv = plan({
      maxRnaFrom20Weeks: "80",
      maxRnaLast4Weeks: "80",
      gestationalAgeWeeks: "31.9",
      birthWeightKg: "1.5",
      currentWeightKg: "1.5",
    });
    expect(pretermHiv.regimenComplete).toBe(false);
    expect(pretermHiv.consultRegimen).toBe(true);
    expect(pretermHiv.zdv?.listed).toBe(true);
    expect(pretermHiv.lamivudine?.listed).toBe(false);
  });

  it.each([
    ["37", "0", "6", "nvp-ge-37"],
    ["34", "0", "4", "nvp-34-to-37-before-1-week"],
    ["34", "6", "4", "nvp-34-to-37-before-1-week"],
    ["34", "7", "6", "nvp-34-to-37-from-1-week"],
    ["33.9", "0", "2", "nvp-32-to-34-before-2-weeks"],
    ["32", "13", "2", "nvp-32-to-34-before-2-weeks"],
    ["32", "14", "4", "nvp-32-to-34-before-4-weeks"],
    ["32", "27", "4", "nvp-32-to-34-before-4-weeks"],
    ["32", "28", "6", "nvp-32-to-34-from-4-weeks"],
  ] as const)("nevirapine at %s weeks on day %s is %s mg/kg", (ga, day, mg, band) => {
    const dose = nevirapineDose({
      gestationalAgeWeeks: ga,
      weightKg: "2.5",
      postnatalAgeDays: day,
      hivType: "hiv-1",
    });
    if (!dose.listed) throw new Error("expected a listed dose");
    expect(dose.bandId).toBe(band);
    expect(dose.oralMgPerKg).toBe(mg);
  });

  it("does not list nevirapine for HIV-2 and uses dolutegravir only inside its band", () => {
    expect(
      nevirapineDose({ gestationalAgeWeeks: "38", weightKg: "3", postnatalAgeDays: "0", hivType: "hiv-2" }).listed,
    ).toBe(false);
    expect(
      presumptiveAnchor({
        gestationalAgeWeeks: "37",
        birthWeightKg: "2.5",
        currentWeightKg: "2.5",
        postnatalAgeDays: "0",
        hivType: "hiv-1-and-hiv-2",
      }).drug,
    ).toBe("dtg");
    expect(
      presumptiveAnchor({
        gestationalAgeWeeks: "34",
        birthWeightKg: "2.5",
        currentWeightKg: "2.5",
        postnatalAgeDays: "0",
        hivType: "hiv-2",
      }),
    ).toEqual({ drug: "not-listed", reason: "hiv-2-outside-dtg-band" });
  });

  it.each([
    ["32", "0", "2", "3tc-before-4-weeks"],
    ["32", "27", "2", "3tc-before-4-weeks"],
    ["32", "28", "4", "3tc-from-4-weeks"],
    ["40", "42", "4", "3tc-from-4-weeks"],
  ] as const)("lamivudine at %s weeks on day %s is %s mg/kg", (ga, day, mg, band) => {
    const dose = lamivudineDose({ gestationalAgeWeeks: ga, weightKg: "2", postnatalAgeDays: day });
    if (!dose.listed) throw new Error("expected a listed dose");
    expect(dose.bandId).toBe(band);
    expect(dose.mgPerDose).toBe(String(2 * Number(mg)));
  });

  it("does not list lamivudine before 32 weeks", () => {
    expect(lamivudineDose({ gestationalAgeWeeks: "31.9", weightKg: "2", postnatalAgeDays: "0" }).listed).toBe(false);
  });
});

describe("maternal antiretroviral list", () => {
  it("is not banded by gestational age", () => {
    const earlier = preferredMaternalArt({ naive: true, cabLaPrep: "no", gestationalAgeWeeks: "12" });
    const later = preferredMaternalArt({ naive: true, cabLaPrep: "no", gestationalAgeWeeks: "36" });
    expect(earlier).toEqual(later);
    if (!earlier.ok) throw new Error("expected a maternal plan");
    expect(earlier.gaBanded).toBe(false);
    expect(earlier.selected).toBeNull();
    expect(earlier.instiPreferred).toBe(true);
    expect(earlier.options).toEqual(["dolutegravir-plus-tdf-or-taf-plus-ftc-or-3tc", "bictegravir-taf-ftc"]);
  });

  it("moves off an integrase inhibitor after cabotegravir PrEP and waits when that history is unknown", () => {
    const exposed = preferredMaternalArt({ naive: true, cabLaPrep: "yes" });
    const unknown = preferredMaternalArt({ naive: true, cabLaPrep: "unknown" });
    const treated = preferredMaternalArt({ naive: false, cabLaPrep: "no" });
    if (!exposed.ok || !unknown.ok || !treated.ok) throw new Error("expected maternal plans");
    expect(exposed.instiPreferred).toBe(false);
    expect(exposed.startBeforeGenotype).toBe(true);
    expect(exposed.options).toEqual(["darunavir-ritonavir-plus-tenofovir-plus-ftc-or-3tc"]);
    expect(unknown.reason).toBe("cab-la-history-required");
    expect(treated.reason).toBe("already-on-art");
    expect(treated.options).toEqual([]);
  });
});
