import type { CitationId } from "@/lib/citations/registry";
import { notAPrescription } from "@/lib/engines/result";

import {
  infantCitations,
  lamivudineDose,
  type MgKgDose,
  presumptiveAnchor,
  type RegimenAnchor,
  zidovudineDose,
} from "./dosing";
import { assessScenario, type HivScenarioId } from "./scenario";
import type { HivCase } from "./schema";

export type PanelOption = {
  id: string;
  zdvWeeks: 2 | 6 | { min: 2; max: 6 };
  anchor: RegimenAnchor | null;
  companionWeeks: { min: 2; max: 6; consensus: false } | null;
};

export type HivPlan = {
  ok: true;
  prescribes: false;
  statement: typeof notAPrescription.statement;
  citations: CitationId[];
  scenario: HivScenarioId;
  earlyInfection: boolean;
  earlyPanelSplit: boolean;
  gaBanded: true;
  maternalGaBanded: false;
  action: "prophylaxis" | "panel-options" | "discontinue" | "not-selected" | "birth-nat-positive-treat" | "conflict";
  selected: string | null;
  optionIds: string[];
  options: PanelOption[] | null;
  zdvWeeks: 2 | 6 | { min: 2; max: 6 } | null;
  companionWeeks: { min: 2; max: 6; consensus: false } | null;
  ifCompanionShorterThan6WeeksAndBirthNatNegative: "continue-zidovudine-to-6-weeks" | null;
  zdv: MgKgDose | null;
  lamivudine: MgKgDose | null;
  anchor: RegimenAnchor | null;
  ftcAlternative: "named-not-dosed" | null;
  regimenComplete: boolean;
  consultDuration: boolean;
  consultRegimen: boolean;
  startWithinHoursOfBirth: 6 | null;
  birthNatNeeded: "not-necessary" | "at-birth" | "negative" | "stop" | "not-selected" | "positive";
  extendedBreastfeedingProphylaxis: "not-selected" | "not-applicable";
};

function infantMeasures(input: HivCase) {
  return {
    gestationalAgeWeeks: input.gestationalAgeWeeks,
    birthWeightKg: input.birthWeightKg,
    currentWeightKg: input.currentWeightKg,
    postnatalAgeDays: input.postnatalAgeDays,
    hivType: input.hivType,
  };
}

function threeDrug(input: HivCase) {
  const zdv = zidovudineDose({
    gestationalAgeWeeks: input.gestationalAgeWeeks,
    weightKg: input.currentWeightKg,
    postnatalAgeDays: input.postnatalAgeDays,
    route: input.route,
  });
  const lamivudine = lamivudineDose({
    gestationalAgeWeeks: input.gestationalAgeWeeks,
    weightKg: input.currentWeightKg,
    postnatalAgeDays: input.postnatalAgeDays,
  });
  const anchor = presumptiveAnchor(infantMeasures(input));
  const anchorListed = anchor.drug !== "not-listed" && anchor.dose.listed;
  const complete = zdv.listed && lamivudine.listed && anchorListed;
  return { zdv, lamivudine, anchor, complete };
}

function zdvOnly(input: HivCase): MgKgDose {
  return zidovudineDose({
    gestationalAgeWeeks: input.gestationalAgeWeeks,
    weightKg: input.currentWeightKg,
    postnatalAgeDays: input.postnatalAgeDays,
    route: input.route,
  });
}

function shell(input: HivCase, scenario: HivScenarioId, earlyInfection: boolean, earlyPanelSplit: boolean): HivPlan {
  return {
    ok: true,
    ...notAPrescription,
    citations: [...infantCitations],
    scenario,
    earlyInfection,
    earlyPanelSplit,
    gaBanded: true,
    maternalGaBanded: false,
    action: "not-selected",
    selected: null,
    optionIds: [],
    options: null,
    zdvWeeks: null,
    companionWeeks: null,
    ifCompanionShorterThan6WeeksAndBirthNatNegative: null,
    zdv: null,
    lamivudine: null,
    anchor: null,
    ftcAlternative: null,
    regimenComplete: false,
    consultDuration: false,
    consultRegimen: false,
    startWithinHoursOfBirth: null,
    birthNatNeeded: "not-selected",
    extendedBreastfeedingProphylaxis: input.breastfeeding ? "not-selected" : "not-applicable",
  };
}

export function buildHivPlan(input: HivCase): HivPlan {
  const assessment = assessScenario(input);
  const base = shell(input, assessment.scenario, assessment.earlyInfection, assessment.earlyPanelSplit);

  if (assessment.scenario === "conflict") {
    return { ...base, action: "conflict", birthNatNeeded: input.birthNat === "positive" ? "positive" : "not-selected" };
  }
  if (assessment.scenario === "insufficient") {
    return base;
  }
  if (assessment.scenario === "discontinued") {
    return { ...base, action: "discontinue", birthNatNeeded: "stop" };
  }
  if (input.birthNat === "positive") {
    return {
      ...base,
      action: "birth-nat-positive-treat",
      consultDuration: true,
      consultRegimen: true,
      birthNatNeeded: "positive",
    };
  }

  const companionWeeks = { min: 2 as const, max: 6 as const, consensus: false as const };
  const drugs = threeDrug(input);
  const zdv = zdvOnly(input);

  if (assessment.scenario === "low" && assessment.earlyPanelSplit) {
    const options: PanelOption[] = [
      { id: "zidovudine-2-weeks", zdvWeeks: 2, anchor: null, companionWeeks: null },
      { id: "presumptive-therapy", zdvWeeks: 6, anchor: drugs.anchor, companionWeeks },
    ];
    return {
      ...base,
      action: "panel-options",
      selected: null,
      optionIds: options.map((option) => option.id),
      options,
      zdv,
      lamivudine: drugs.lamivudine,
      anchor: drugs.anchor,
      ftcAlternative: "named-not-dosed",
      consultDuration: true,
      consultRegimen: !drugs.complete,
      startWithinHoursOfBirth: 6,
      birthNatNeeded: birthNatForLow(input, true),
    };
  }

  if (assessment.scenario === "low") {
    return {
      ...base,
      action: "prophylaxis",
      selected: "zidovudine-2-weeks",
      optionIds: ["zidovudine-2-weeks"],
      zdvWeeks: 2,
      zdv,
      regimenComplete: zdv.listed,
      consultRegimen: !zdv.listed,
      startWithinHoursOfBirth: 6,
      birthNatNeeded: birthNatForLow(input, false),
    };
  }

  if (assessment.scenario === "low-to-moderate") {
    const options: PanelOption[] = [
      {
        id: "presumptive-then-zidovudine",
        zdvWeeks: { min: 2, max: 6 },
        anchor: drugs.anchor,
        companionWeeks,
      },
      { id: "zidovudine-alone", zdvWeeks: { min: 2, max: 6 }, anchor: null, companionWeeks: null },
    ];
    return {
      ...base,
      action: "panel-options",
      selected: null,
      optionIds: options.map((option) => option.id),
      options,
      zdv,
      lamivudine: drugs.lamivudine,
      anchor: drugs.anchor,
      ftcAlternative: "named-not-dosed",
      consultDuration: true,
      consultRegimen: !drugs.complete,
      startWithinHoursOfBirth: 6,
      birthNatNeeded: input.birthNat === "negative" ? "negative" : "at-birth",
    };
  }

  const presumptive = assessment.scenario === "high" || assessment.scenario === "unconfirmed";
  if (!presumptive) return base;

  return {
    ...base,
    action: "prophylaxis",
    selected: "presumptive-therapy",
    optionIds: ["presumptive-therapy"],
    zdvWeeks: 6,
    companionWeeks,
    ifCompanionShorterThan6WeeksAndBirthNatNegative: "continue-zidovudine-to-6-weeks",
    zdv: drugs.zdv,
    lamivudine: drugs.lamivudine,
    anchor: drugs.anchor,
    ftcAlternative: "named-not-dosed",
    regimenComplete: drugs.complete,
    consultDuration: true,
    consultRegimen: !drugs.complete,
    startWithinHoursOfBirth: 6,
    birthNatNeeded: input.birthNat === "negative" ? "negative" : "at-birth",
  };
}

function birthNatForLow(input: HivCase, panel: boolean): HivPlan["birthNatNeeded"] {
  if (input.birthNat === "negative") return "negative";
  if (!panel && !input.breastfeeding) return "not-necessary";
  return "at-birth";
}
