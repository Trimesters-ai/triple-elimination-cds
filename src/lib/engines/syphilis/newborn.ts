import type { CitationId } from "@/lib/citations/registry";
import { decimal, isGreaterThan, multiply } from "@/lib/engines/decimal";
import { type Cited, notAPrescription } from "@/lib/engines/result";

export const newbornPenicillinCitations = ["cdc-sti-2021-congenital-syphilis"] as const satisfies readonly CitationId[];

export const unitsPerKgPerDose = "50000";
export const adultCapUnits = "2400000";

export const aqueousRouteLock = "IV ONLY";
export const intramuscularRouteLock = "IM ONLY (Anterolateral Thigh) — NEVER Administer IV";

export const tenDayIndication =
  "Required for scenario 1, or for scenario 2 if any evaluation is abnormal, not performed, cerebrospinal fluid is uninterpretable, or follow-up is uncertain.";

export const singleDoseIndication =
  "Scenario 3, or scenario 2 only if cerebrospinal fluid, CBC/platelets, and long-bone radiographs are all completely normal and follow-up is assured.";

export const missedDoseRestartAlert = "Restart the entire 10-day course if more than 24 hours are missed.";

export const singleDoseBenzathineWarning =
  "Single-dose benzathine penicillin G intramuscularly is inadequate when maternal treatment was untreated or inadequate, including inadvertent Bicillin C-R, unless cerebrospinal fluid, CBC/platelets, and long-bone radiographs are all completely normal and follow-up is certain. If early syphilis is untreated at delivery, the 10-day course is preferred.";

export type CappedUnits = {
  unitsPerDose: string;
  cappedAtAdultMax: boolean;
};

export function weightKgFromGrams(weightGrams: string): string {
  return decimal(weightGrams).dividedBy(1000).toString();
}

export function cappedUnitsPerDose(weightKg: string): CappedUnits {
  const raw = multiply(weightKg, unitsPerKgPerDose);
  if (isGreaterThan(raw, adultCapUnits)) {
    return { unitsPerDose: adultCapUnits, cappedAtAdultMax: true };
  }
  return { unitsPerDose: raw, cappedAtAdultMax: false };
}

export type NewbornPenicillinPlan = Cited & {
  ok: true;
  weightKg: string;
  unitsPerKgPerDose: typeof unitsPerKgPerDose;
  adultCapUnits: typeof adultCapUnits;
  unitsPerDose: string;
  cappedAtAdultMax: boolean;
  tenDay: {
    indication: typeof tenDayIndication;
    aqueous: {
      unitsPerDose: string;
      routeLock: typeof aqueousRouteLock;
      schedule: "q12h (days 1–7 of life), then q8h through day 10";
      restartAlert: typeof missedDoseRestartAlert;
    };
    procaine: {
      unitsPerDose: string;
      routeLock: typeof intramuscularRouteLock;
      schedule: "once daily for 10 days";
    };
  };
  singleDose: {
    indication: typeof singleDoseIndication;
    warning: typeof singleDoseBenzathineWarning;
    benzathine: {
      product: "Bicillin L-A";
      unitsPerDose: string;
      routeLock: typeof intramuscularRouteLock;
      schedule: "single dose";
    };
  };
};

export function newbornPenicillinPlan(weightKg: string): NewbornPenicillinPlan {
  const dose = cappedUnitsPerDose(weightKg);
  return {
    ok: true,
    ...notAPrescription,
    citations: [...newbornPenicillinCitations],
    weightKg,
    unitsPerKgPerDose,
    adultCapUnits,
    unitsPerDose: dose.unitsPerDose,
    cappedAtAdultMax: dose.cappedAtAdultMax,
    tenDay: {
      indication: tenDayIndication,
      aqueous: {
        unitsPerDose: dose.unitsPerDose,
        routeLock: aqueousRouteLock,
        schedule: "q12h (days 1–7 of life), then q8h through day 10",
        restartAlert: missedDoseRestartAlert,
      },
      procaine: {
        unitsPerDose: dose.unitsPerDose,
        routeLock: intramuscularRouteLock,
        schedule: "once daily for 10 days",
      },
    },
    singleDose: {
      indication: singleDoseIndication,
      warning: singleDoseBenzathineWarning,
      benzathine: {
        product: "Bicillin L-A",
        unitsPerDose: dose.unitsPerDose,
        routeLock: intramuscularRouteLock,
        schedule: "single dose",
      },
    },
  };
}
