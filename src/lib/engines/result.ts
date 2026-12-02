import type { ZodError } from "zod";

import type { CitationId } from "@/lib/citations/registry";

export const notAPrescription = {
  prescribes: false as const,
  statement: "This engine reports the cited regimen. It does not prescribe.",
};

export type EngineFailure = {
  ok: false;
  prescribes: false;
  issues: string[];
};

export function failure(issues: string[]): EngineFailure {
  return { ok: false, prescribes: false, issues };
}

export function zodFailure(error: ZodError): EngineFailure {
  return failure(error.issues.map((issue) => issue.message));
}

export type Cited = {
  prescribes: false;
  statement: typeof notAPrescription.statement;
  citations: CitationId[];
};
