import type { CitationId } from "@/lib/citations/registry";
import { isGreaterThanOrEqual, isLessThan } from "@/lib/engines/decimal";
import { type EngineFailure, notAPrescription, zodFailure } from "@/lib/engines/result";

import { type MaternalHbvInput, maternalHbvSchema } from "./schema";

export const dnaLineIuPerMl = "200000";

export const maternalHbvCitations = [
  "who-2024-chronic-hepatitis-b",
  "cdc-hbv-perinatal-algorithm",
] as const satisfies readonly CitationId[];

export const maternalSteps = [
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
  "tx-from-28",
  "tx-birth",
] as const;

export type MaternalStep = (typeof maternalSteps)[number];

export type MaternalHbvPlan = {
  ok: true;
  prescribes: false;
  statement: typeof notAPrescription.statement;
  citations: CitationId[];
  step: MaternalStep;
  dnaLineIuPerMl: "200000";
  eligible: boolean | null;
  eligibilityReason: "dna-at-or-past-200000" | "hbeag-positive" | "neither-dna-nor-hbeag" | null;
  selectedClock: null;
  clocks: Array<"who-second-trimester" | "cdc-smfm-28-to-32-weeks">;
  productChoice: null;
  doesNotChooseTafVersusTdf: true;
  stopProduct: "tenofovir-disoproxil-fumarate" | null;
  postpartumAltWatch: boolean;
  conditional: boolean;
};

function emptyPlan(step: MaternalStep, extra: Partial<MaternalHbvPlan> = {}): MaternalHbvPlan {
  return {
    ok: true,
    ...notAPrescription,
    citations: [...maternalHbvCitations],
    step,
    dnaLineIuPerMl: "200000",
    eligible: null,
    eligibilityReason: null,
    selectedClock: null,
    clocks: [],
    productChoice: null,
    doesNotChooseTafVersusTdf: true,
    stopProduct: null,
    postpartumAltWatch: false,
    conditional: false,
    ...extra,
  };
}

function timing(input: MaternalHbvInput, reason: NonNullable<MaternalHbvPlan["eligibilityReason"]>): MaternalHbvPlan {
  const eligible = {
    eligible: true as const,
    eligibilityReason: reason,
    conditional: reason === "neither-dna-nor-hbeag",
  };
  if (input.atBirth) {
    return emptyPlan("tx-birth", {
      ...eligible,
      stopProduct: "tenofovir-disoproxil-fumarate",
      postpartumAltWatch: true,
    });
  }
  if (input.gestationalAgeWeeks === null) return emptyPlan("needs-gestational-age", eligible);
  if (isLessThan(input.gestationalAgeWeeks, "14")) {
    return emptyPlan("later-tx", eligible);
  }
  if (isLessThan(input.gestationalAgeWeeks, "28")) {
    return emptyPlan("two-clocks", {
      ...eligible,
      clocks: ["who-second-trimester", "cdc-smfm-28-to-32-weeks"],
    });
  }
  return emptyPlan("tx-from-28", eligible);
}

function positivePath(input: MaternalHbvInput): MaternalHbvPlan {
  if (input.gestationalAgeWeeks === null && input.dna === "missing") {
    return emptyPlan("needs-gestational-age");
  }
  if (input.dna === null) return emptyPlan("dna-due");
  if (input.dna === "missing") {
    if (input.gestationalAgeWeeks !== null && isLessThan(input.gestationalAgeWeeks, "26")) {
      return emptyPlan("dna-later");
    }
    return emptyPlan("dna-due");
  }
  if (input.dna === "unavailable") {
    if (input.hbeag === null) return emptyPlan("needs-hbeag");
    if (input.hbeag === "negative") return emptyPlan("no-proxy", { eligible: false });
    if (input.hbeag === "positive") return timing(input, "hbeag-positive");
    return timing(input, "neither-dna-nor-hbeag");
  }
  if (isLessThan(input.dna.iuPerMl, dnaLineIuPerMl)) {
    return emptyPlan("dna-below", { eligible: false });
  }
  if (isGreaterThanOrEqual(input.dna.iuPerMl, dnaLineIuPerMl)) {
    return timing(input, "dna-at-or-past-200000");
  }
  return emptyPlan("dna-due");
}

export function buildMaternalHbvPlan(input: MaternalHbvInput): MaternalHbvPlan {
  if (input.hbsag === "missing") return emptyPlan("hbsag-due");

  if (input.hbsag === "negative") {
    if (input.admission === null) return emptyPlan("needs-admission");
    if (input.admission === "no") return emptyPlan("screen-complete", { eligible: false });
    if (input.admission === "before-admission") return emptyPlan("admit-later");
    if (input.admissionResult === null) return emptyPlan("needs-admission-result");
    if (input.admissionResult === "negative") return emptyPlan("screen-complete", { eligible: false });
    return positivePath(input);
  }

  return positivePath(input);
}

export function evaluateMaternalHbv(input: unknown): MaternalHbvPlan | EngineFailure {
  const parsed = maternalHbvSchema.safeParse(input);
  if (!parsed.success) return zodFailure(parsed.error);
  return buildMaternalHbvPlan(parsed.data);
}
