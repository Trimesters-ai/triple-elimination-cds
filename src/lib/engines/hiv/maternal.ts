import type { CitationId } from "@/lib/citations/registry";
import { type EngineFailure, notAPrescription, zodFailure } from "@/lib/engines/result";

import { type MaternalArtInput, maternalArtSchema } from "./schema";

export const maternalArtCitations = ["nih-perinatal-initial-art"] as const satisfies readonly CitationId[];

export type MaternalArtPlan = {
  ok: true;
  prescribes: false;
  statement: typeof notAPrescription.statement;
  citations: CitationId[];
  gaBanded: false;
  selection: "not-made" | "preferred-class";
  reason: "already-on-art" | "cab-la-history-required" | "prior-cab-la" | "naive-without-cab-la";
  selected: null;
  instiPreferred: boolean | null;
  startBeforeGenotype: boolean;
  options: string[];
};

function planFor(input: MaternalArtInput): MaternalArtPlan {
  const base = {
    ok: true as const,
    ...notAPrescription,
    citations: [...maternalArtCitations],
    gaBanded: false as const,
    selected: null,
  };

  if (!input.naive) {
    return {
      ...base,
      selection: "not-made",
      reason: "already-on-art",
      instiPreferred: null,
      startBeforeGenotype: false,
      options: [],
    };
  }

  if (input.cabLaPrep === "unknown") {
    return {
      ...base,
      selection: "not-made",
      reason: "cab-la-history-required",
      instiPreferred: null,
      startBeforeGenotype: false,
      options: [],
    };
  }

  if (input.cabLaPrep === "yes") {
    return {
      ...base,
      selection: "preferred-class",
      reason: "prior-cab-la",
      instiPreferred: false,
      startBeforeGenotype: true,
      options: ["darunavir-ritonavir-plus-tenofovir-plus-ftc-or-3tc"],
    };
  }

  return {
    ...base,
    selection: "preferred-class",
    reason: "naive-without-cab-la",
    instiPreferred: true,
    startBeforeGenotype: false,
    options: ["dolutegravir-plus-tdf-or-taf-plus-ftc-or-3tc", "bictegravir-taf-ftc"],
  };
}

export function preferredMaternalArt(input: unknown): MaternalArtPlan | EngineFailure {
  const parsed = maternalArtSchema.safeParse(input);
  if (!parsed.success) return zodFailure(parsed.error);
  return planFor(parsed.data);
}
