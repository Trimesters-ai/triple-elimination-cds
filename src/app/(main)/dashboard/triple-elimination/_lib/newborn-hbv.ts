import Decimal from "decimal.js";

import { plainDecimal } from "@/lib/engines/decimal";
import type { BirthDosePlan } from "@/lib/engines/hbv/birth-dose";
import { planBirthDose } from "@/lib/engines/hbv/machine";
import type { HbsAg } from "@/lib/engines/hbv/schema";

export function decimalGrams(grams: number): string | null {
  if (!Number.isFinite(grams) || grams < 0) return null;
  const text = new Decimal(grams.toFixed(3)).toString();
  if (!plainDecimal.test(text)) return null;
  return text;
}

export function recordedMaternalHbsAg(answers: Record<string, string>): HbsAg | null {
  if (answers["admit-result"] === "positive" || answers.hbsag === "positive") return "positive";
  if (answers.hbsag === "negative" && (answers.admission === "no" || answers["admit-result"] === "negative")) {
    return "negative";
  }
  return null;
}

export function birthDoseForNewborn(weightGrams: number | null, hbsag: HbsAg | null) {
  if (weightGrams === null || hbsag === null) return null;
  const grams = decimalGrams(weightGrams);
  if (grams === null) return null;
  const plan = planBirthDose({ weightGrams: grams, hbsag });
  if (!plan.ok) return null;
  return plan;
}

export function birthDoseSafetyLines(plan: BirthDosePlan): string[] {
  const lines = [
    `Pediatric single-antigen hepatitis B vaccine ${plan.pediatricSingleAntigenVolumeMl} mL intramuscularly.`,
    `Hepatitis B immune globulin ${plan.hbigVolumeMl} mL intramuscularly in a separate thigh.`,
    "Do not use an adult 1.0 mL formulation or a combination vaccine before 6 weeks of age.",
    "Maternal tenofovir does not replace newborn hepatitis B immune globulin and hepatitis B vaccine.",
  ];
  if (plan.vaccineAtBirth && plan.vaccineDeadlineHours === 12 && plan.hbig === "within-12-hours") {
    lines.push("Give hepatitis B vaccine and HBIG within 12 hours of birth.");
  }
  if (!plan.birthDoseCountsTowardSeries) {
    lines.push("This birth dose does not count toward the 3-dose primary series.");
  }
  if (plan.deferredFirstDose) {
    lines.push("Defer the first hepatitis B vaccine dose until hospital discharge or age 1 month.");
  }
  return lines;
}
