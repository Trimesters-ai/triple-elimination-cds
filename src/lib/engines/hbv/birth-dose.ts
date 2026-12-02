import type { CitationId } from "@/lib/citations/registry";
import { isLessThan } from "@/lib/engines/decimal";
import { type Cited, notAPrescription } from "@/lib/engines/result";

import type { HbsAg } from "./schema";

export const birthWeightGrams = "2000";

export const birthDoseCitations = [
  "cdc-acip-hepb-infant-schedule",
  "cdc-child-schedule-hepb-notes",
] as const satisfies readonly CitationId[];

export type BirthWeightBand = "under-2000-g" | "at-or-above-2000-g";

export type HbigPlan = "within-12-hours" | "if-mother-positive-by-day-7" | "not-indicated";

export type BirthDosePlan = Cited & {
  birthWeightBand: BirthWeightBand;
  maternalHbsAg: HbsAg;
  vaccineAtBirth: boolean;
  vaccineDeadlineHours: 12 | 24 | null;
  deferredFirstDose: "hospital-discharge-or-age-1-month" | null;
  hbig: HbigPlan;
  hbigDeadlineAgeDays: 7 | null;
  birthProduct: "single-antigen";
  birthDoseCountsTowardSeries: boolean;
  singleAntigenDoses: 3 | 4;
  finalDoseMinimumAgeWeeks: 24;
  serology: "hbsag-and-anti-hbs-at-9-to-12-months" | "not-indicated-for-negative-mother";
  combinationScheduleNotSelected: true;
  pediatricSingleAntigenVolumeMl: "0.5";
  hbigVolumeMl: "0.5";
  separateAnatomicThighs: true;
  adult1MlFormulationRejected: true;
  combinationVaccineBeforeAgeWeeks: 6;
  maternalTdfReplacesNewbornImmunoprophylaxis: false;
};

export function birthWeightBand(weightGrams: string): BirthWeightBand {
  return isLessThan(weightGrams, birthWeightGrams) ? "under-2000-g" : "at-or-above-2000-g";
}

export function buildBirthDosePlan(weightGrams: string, hbsag: HbsAg): BirthDosePlan {
  const band = birthWeightBand(weightGrams);
  const low = band === "under-2000-g";
  const exposed = hbsag === "positive" || hbsag === "unknown";
  const lowExposed = low && exposed;
  const lowNegative = low && hbsag === "negative";

  let hbig: HbigPlan = "not-indicated";
  let hbigDeadlineAgeDays: 7 | null = null;
  if (hbsag === "positive" || lowExposed) {
    hbig = "within-12-hours";
  } else if (hbsag === "unknown") {
    hbig = "if-mother-positive-by-day-7";
    hbigDeadlineAgeDays = 7;
  }

  let vaccineDeadlineHours: 12 | 24 | null = 12;
  let vaccineAtBirth = true;
  let deferredFirstDose: BirthDosePlan["deferredFirstDose"] = null;
  if (lowNegative) {
    vaccineAtBirth = false;
    vaccineDeadlineHours = null;
    deferredFirstDose = "hospital-discharge-or-age-1-month";
  } else if (!low && hbsag === "negative") {
    vaccineDeadlineHours = 24;
  }

  return {
    ...notAPrescription,
    citations: [...birthDoseCitations],
    birthWeightBand: band,
    maternalHbsAg: hbsag,
    vaccineAtBirth,
    vaccineDeadlineHours,
    deferredFirstDose,
    hbig,
    hbigDeadlineAgeDays,
    birthProduct: "single-antigen",
    birthDoseCountsTowardSeries: !lowExposed,
    singleAntigenDoses: lowExposed ? 4 : 3,
    finalDoseMinimumAgeWeeks: 24,
    serology: hbsag === "negative" ? "not-indicated-for-negative-mother" : "hbsag-and-anti-hbs-at-9-to-12-months",
    combinationScheduleNotSelected: true,
    pediatricSingleAntigenVolumeMl: "0.5",
    hbigVolumeMl: "0.5",
    separateAnatomicThighs: true,
    adult1MlFormulationRejected: true,
    combinationVaccineBeforeAgeWeeks: 6,
    maternalTdfReplacesNewbornImmunoprophylaxis: false,
  };
}
