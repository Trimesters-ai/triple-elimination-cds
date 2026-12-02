import type { CitationId } from "@/lib/citations/registry";
import {
  isEqual,
  isGreaterThan,
  isGreaterThanOrEqual,
  isLessThan,
  isLessThanOrEqual,
  subtract,
} from "@/lib/engines/decimal";
import { type Cited, notAPrescription } from "@/lib/engines/result";

import type { BenzathineDose, EarlyCase, LateCase, NeuroCase } from "./schema";

export const earlyCitations = [
  "cdc-sti-2021-syphilis-pregnancy",
  "acog-syphilis-pregnancy-faq",
] as const satisfies CitationId[];

export const lateCitations = [
  "cdc-sti-2021-syphilis-pregnancy",
  "cdc-sti-2021-latent-syphilis",
  "acog-syphilis-pregnancy-faq",
] as const satisfies CitationId[];

export const neuroCitations = [
  "cdc-sti-2021-neurosyphilis",
  "cdc-sti-2021-syphilis-pregnancy",
  "acog-syphilis-pregnancy-faq",
] as const satisfies CitationId[];

const citedBenzathineMillionUnits = "2.4";

export const bicillinCrInadequateStatement = "Inadvertent Bicillin C-R is inadequate maternal treatment.";

export function recordedBicillinCr(products: readonly string[]): boolean {
  return products.includes("bicillin-cr");
}
const optimalIntervalDays = "7";
const maxLateIntervalDays = "9";
const fetalDays = "30";

export type CourseIssue =
  | { code: "wrong-product"; day: string; product: BenzathineDose["product"] }
  | { code: "wrong-amount"; day: string; millionUnits: string }
  | { code: "day-not-after-previous"; day: string }
  | { code: "interval-over-9-days"; fromDay: string; toDay: string; days: string }
  | { code: "extra-dose"; day: string };

export type DoseGap = {
  fromDay: string;
  toDay: string;
  days: string;
  acceptable: boolean;
  optimal: boolean;
};

export type FetalStatus = "not-used" | "not-assessed" | "course-incomplete" | "met" | "not-met";

export type FetalLine = {
  status: FetalStatus;
  daysBeforeEnd: string | null;
};

export type LateContext = {
  series: BenzathineDose[];
  voided: BenzathineDose[];
  restarts: number;
  issues: CourseIssue[];
  gaps: DoseGap[];
};

export function initialLateContext(): LateContext {
  return { series: [], voided: [], restarts: 0, issues: [], gaps: [] };
}

export function sortDoses(doses: BenzathineDose[]): BenzathineDose[] {
  return [...doses].sort((left, right) => {
    if (isLessThan(left.day, right.day)) return -1;
    if (isLessThan(right.day, left.day)) return 1;
    return 0;
  });
}

export function fetalLine(input: {
  lossAfter20Weeks: boolean;
  pregnancyEndDay: string | null;
  anchorDay: string | null;
  courseComplete: boolean;
}): FetalLine {
  if (input.lossAfter20Weeks) {
    return { status: "not-used", daysBeforeEnd: null };
  }
  if (!input.courseComplete) {
    return { status: "course-incomplete", daysBeforeEnd: null };
  }
  if (input.pregnancyEndDay === null || input.anchorDay === null) {
    return { status: "not-assessed", daysBeforeEnd: null };
  }
  const daysBeforeEnd = subtract(input.pregnancyEndDay, input.anchorDay);
  return {
    status: isGreaterThanOrEqual(daysBeforeEnd, fetalDays) ? "met" : "not-met",
    daysBeforeEnd,
  };
}

function acceptableBenzathine(dose: BenzathineDose): CourseIssue | null {
  if (dose.product !== "bicillin-la") {
    return { code: "wrong-product", day: dose.day, product: dose.product };
  }
  if (!isEqual(dose.millionUnits, citedBenzathineMillionUnits)) {
    return { code: "wrong-amount", day: dose.day, millionUnits: dose.millionUnits };
  }
  return null;
}

export function foldLateDose(state: LateContext, dose: BenzathineDose): LateContext {
  const productIssue = acceptableBenzathine(dose);
  if (productIssue) {
    return { ...state, issues: [...state.issues, productIssue] };
  }

  const previous = state.series[state.series.length - 1];
  if (!previous) {
    return { ...state, series: [dose] };
  }
  if (!isGreaterThan(dose.day, previous.day)) {
    return { ...state, issues: [...state.issues, { code: "day-not-after-previous", day: dose.day }] };
  }

  const days = subtract(dose.day, previous.day);
  if (isGreaterThan(days, maxLateIntervalDays)) {
    return {
      series: [dose],
      voided: [...state.voided, ...state.series],
      restarts: state.restarts + 1,
      issues: [...state.issues, { code: "interval-over-9-days", fromDay: previous.day, toDay: dose.day, days }],
      gaps: [...state.gaps, { fromDay: previous.day, toDay: dose.day, days, acceptable: false, optimal: false }],
    };
  }

  return {
    ...state,
    series: [...state.series, dose],
    gaps: [
      ...state.gaps,
      {
        fromDay: previous.day,
        toDay: dose.day,
        days,
        acceptable: true,
        optimal: isEqual(days, optimalIntervalDays),
      },
    ],
  };
}

export type AllergyGate = {
  allergy: "none" | "desensitization-required" | "desensitized";
  alternativesListed: [];
};

export function allergyGate(input: { penicillinAllergy: boolean; desensitized: boolean }): AllergyGate {
  if (input.penicillinAllergy && !input.desensitized) {
    return { allergy: "desensitization-required", alternativesListed: [] };
  }
  if (input.penicillinAllergy) {
    return { allergy: "desensitized", alternativesListed: [] };
  }
  return { allergy: "none", alternativesListed: [] };
}

type EarlyPlan = Cited & {
  ok: true;
  stage: "early";
  state: "desensitization" | "early";
  citedMillionUnits: "2.4";
  citedProduct: "bicillin-la";
  requiredDoseMet: boolean;
  requiredDoseDay: string | null;
  optionalSecond: "not-given" | "cited-7-day" | "off-interval";
  restarts: 0;
  issues: CourseIssue[];
  fetal: FetalLine;
  allergy: AllergyGate["allergy"];
  alternativesListed: [];
  missedDoseRule: "not-applied-to-the-one-dose-course";
  bicillinCrInadequate: boolean;
};

export function planEarly(input: EarlyCase): EarlyPlan {
  const gate = allergyGate(input);
  const base = {
    ok: true as const,
    ...notAPrescription,
    stage: "early" as const,
    citedMillionUnits: "2.4" as const,
    citedProduct: "bicillin-la" as const,
    citations: [...earlyCitations],
    allergy: gate.allergy,
    alternativesListed: [] as [],
    missedDoseRule: "not-applied-to-the-one-dose-course" as const,
    restarts: 0 as const,
    bicillinCrInadequate: recordedBicillinCr(input.doses.map((dose) => dose.product)),
  };

  if (gate.allergy === "desensitization-required") {
    return {
      ...base,
      state: "desensitization",
      requiredDoseMet: false,
      requiredDoseDay: null,
      optionalSecond: "not-given",
      issues: [],
      fetal: { status: "not-assessed", daysBeforeEnd: null },
    };
  }

  const issues: CourseIssue[] = [];
  let required: BenzathineDose | null = null;
  const doses = sortDoses(input.doses);
  for (const dose of doses) {
    const issue = acceptableBenzathine(dose);
    if (issue) {
      issues.push(issue);
      continue;
    }
    if (!required) {
      required = dose;
      continue;
    }
    if (!isGreaterThan(dose.day, required.day)) {
      issues.push({ code: "day-not-after-previous", day: dose.day });
      continue;
    }
    issues.push({ code: "extra-dose", day: dose.day });
  }

  const optional = doses.find(
    (dose) =>
      required !== null &&
      dose !== required &&
      acceptableBenzathine(dose) === null &&
      isGreaterThan(dose.day, required.day),
  );
  let optionalSecond: EarlyPlan["optionalSecond"] = "not-given";
  if (required && optional) {
    optionalSecond = isEqual(subtract(optional.day, required.day), optimalIntervalDays)
      ? "cited-7-day"
      : "off-interval";
  }

  const requiredDoseMet = required !== null;
  return {
    ...base,
    state: "early",
    requiredDoseMet,
    requiredDoseDay: required?.day ?? null,
    optionalSecond,
    issues,
    fetal: fetalLine({
      lossAfter20Weeks: input.lossAfter20Weeks,
      pregnancyEndDay: input.pregnancyEndDay,
      anchorDay: required?.day ?? null,
      courseComplete: requiredDoseMet,
    }),
  };
}

export type LatePlan = Cited & {
  ok: true;
  stage: "late";
  state: "desensitization" | "collecting" | "complete";
  citedDoses: 3;
  citedMillionUnits: "2.4";
  citedProduct: "bicillin-la";
  citedIntervalDays: "7";
  maxIntervalDays: "9";
  missedDoseRule: "greater-than-9-days-restarts-the-full-course";
  complete: boolean;
  restarts: number;
  seriesDays: string[];
  voidedDays: string[];
  gaps: DoseGap[];
  issues: CourseIssue[];
  fetal: FetalLine;
  allergy: AllergyGate["allergy"];
  alternativesListed: [];
  bicillinCrInadequate: boolean;
};

export function planLate(input: LateCase, context: LateContext, state: "collecting" | "complete"): LatePlan {
  const gate = allergyGate(input);
  const blocked = gate.allergy === "desensitization-required";
  const complete = !blocked && state === "complete";
  const anchorDay = complete ? (context.series[0]?.day ?? null) : null;
  return {
    ok: true,
    ...notAPrescription,
    stage: "late",
    state: blocked ? "desensitization" : state,
    citations: [...lateCitations],
    citedDoses: 3,
    citedMillionUnits: "2.4",
    citedProduct: "bicillin-la",
    citedIntervalDays: "7",
    maxIntervalDays: "9",
    missedDoseRule: "greater-than-9-days-restarts-the-full-course",
    complete,
    restarts: blocked ? 0 : context.restarts,
    seriesDays: blocked ? [] : context.series.map((dose) => dose.day),
    voidedDays: blocked ? [] : context.voided.map((dose) => dose.day),
    gaps: blocked ? [] : context.gaps,
    issues: blocked ? [] : context.issues,
    fetal: blocked
      ? { status: "not-assessed", daysBeforeEnd: null }
      : fetalLine({
          lossAfter20Weeks: input.lossAfter20Weeks,
          pregnancyEndDay: input.pregnancyEndDay,
          anchorDay,
          courseComplete: complete,
        }),
    allergy: gate.allergy,
    alternativesListed: [],
    bicillinCrInadequate: recordedBicillinCr(input.doses.map((dose) => dose.product)),
  };
}

export type NeuroPlan = Cited & {
  ok: true;
  stage: "neuro";
  state: "desensitization" | "neuro";
  citedDailyRangeMillionUnits: { min: "18"; max: "24" };
  citedDurationDays: { min: "10"; max: "14" };
  enteredDailyMillionUnits: string;
  enteredDurationDays: string;
  matchesCitedCourse: boolean;
  benzathineAloneEnough: false;
  aqueous: boolean;
  unitsInRange: boolean;
  unitsBelow: boolean;
  unitsAbove: boolean;
  durationShort: boolean;
  durationLong: boolean;
  fetal: FetalLine;
  allergy: AllergyGate["allergy"];
  alternativesListed: [];
  bicillinCrInadequate: boolean;
};

export function planNeuro(input: NeuroCase): NeuroPlan {
  const gate = allergyGate(input);
  const aqueous = input.product === "aqueous-crystalline";
  const unitsOk =
    isGreaterThanOrEqual(input.millionUnitsPerDay, "18") && isLessThanOrEqual(input.millionUnitsPerDay, "24");
  const daysOk = isGreaterThanOrEqual(input.durationDays, "10") && isLessThanOrEqual(input.durationDays, "14");
  const blocked = gate.allergy === "desensitization-required";
  const matchesCitedCourse = !blocked && aqueous && unitsOk && daysOk;
  const unitsBelow = aqueous && isLessThan(input.millionUnitsPerDay, "18");
  const unitsAbove = aqueous && isGreaterThan(input.millionUnitsPerDay, "24");
  const durationShort = aqueous && isLessThan(input.durationDays, "10");
  const durationLong = aqueous && isGreaterThan(input.durationDays, "14");
  return {
    ok: true,
    ...notAPrescription,
    stage: "neuro",
    state: gate.allergy === "desensitization-required" ? "desensitization" : "neuro",
    citations: [...neuroCitations],
    citedDailyRangeMillionUnits: { min: "18", max: "24" },
    citedDurationDays: { min: "10", max: "14" },
    enteredDailyMillionUnits: input.millionUnitsPerDay,
    enteredDurationDays: input.durationDays,
    matchesCitedCourse,
    benzathineAloneEnough: false,
    unitsInRange: unitsOk,
    unitsBelow,
    unitsAbove,
    durationShort,
    durationLong,
    aqueous,
    fetal: blocked
      ? { status: "not-assessed", daysBeforeEnd: null }
      : fetalLine({
          lossAfter20Weeks: input.lossAfter20Weeks,
          pregnancyEndDay: input.pregnancyEndDay,
          anchorDay: input.courseStartDay,
          courseComplete: matchesCitedCourse,
        }),
    allergy: gate.allergy,
    alternativesListed: [],
    bicillinCrInadequate: input.product === "bicillin-cr",
  };
}
