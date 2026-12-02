import { isGreaterThanOrEqual, isLessThan } from "@/lib/engines/decimal";

import type { HivCase } from "./schema";

export const hivScenarioIds = [
  "low",
  "high",
  "low-to-moderate",
  "unconfirmed",
  "discontinued",
  "insufficient",
  "conflict",
] as const;

export type HivScenarioId = (typeof hivScenarioIds)[number];

const rnaLine = "50";

export type ScenarioAssessment = {
  scenario: HivScenarioId;
  earlyInfection: boolean;
  earlyPanelSplit: boolean;
};

function atOrPastLine(rna: string): boolean {
  return isGreaterThanOrEqual(rna, rnaLine);
}

export function assessScenario(input: HivCase): ScenarioAssessment {
  const earlyInfection = input.earlyInfection;

  if (input.unconfirmedPositive && input.supplementalResult === "negative") {
    if (input.birthNat === "positive") {
      return { scenario: "conflict", earlyInfection, earlyPanelSplit: false };
    }
    return { scenario: "discontinued", earlyInfection, earlyPanelSplit: false };
  }

  if (input.unconfirmedPositive && input.supplementalResult === "pending") {
    return { scenario: "unconfirmed", earlyInfection, earlyPanelSplit: false };
  }

  if (input.unconfirmedPositive && input.supplementalResult === "positive") {
    return { scenario: "high", earlyInfection, earlyPanelSplit: false };
  }

  const from20 = input.maxRnaFrom20Weeks;
  const last4 = input.maxRnaLast4Weeks;
  const presumed = input.presumedViremiaLast4Weeks;

  if (from20 !== null && last4 !== null && isLessThan(from20, last4)) {
    return { scenario: "conflict", earlyInfection, earlyPanelSplit: false };
  }
  if (last4 !== null && isLessThan(last4, rnaLine) && presumed) {
    return { scenario: "conflict", earlyInfection, earlyPanelSplit: false };
  }

  const last4High = presumed || (last4 !== null && atOrPastLine(last4));
  if (last4High) {
    return { scenario: "high", earlyInfection, earlyPanelSplit: false };
  }

  const from20High = from20 !== null && atOrPastLine(from20);
  const last4Suppressed = last4 !== null && isLessThan(last4, rnaLine);
  if (from20High && last4Suppressed) {
    return { scenario: "low-to-moderate", earlyInfection, earlyPanelSplit: earlyInfection };
  }

  const from20Suppressed = from20 !== null && isLessThan(from20, rnaLine);
  const last4AllowsLow = last4 === null || isLessThan(last4, rnaLine);
  if (from20Suppressed && last4AllowsLow && !presumed) {
    return { scenario: "low", earlyInfection, earlyPanelSplit: earlyInfection };
  }

  return { scenario: "insufficient", earlyInfection, earlyPanelSplit: false };
}
