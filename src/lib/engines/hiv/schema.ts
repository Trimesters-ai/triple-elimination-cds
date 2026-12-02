import { z } from "zod";

import { decimalString, integerString, isLessThan } from "@/lib/engines/decimal";

const rna = z.union([decimalString("10000000", "HIV RNA"), z.null()]);

export const hivCaseSchema = z
  .object({
    maxRnaFrom20Weeks: rna,
    maxRnaLast4Weeks: rna,
    presumedViremiaLast4Weeks: z.boolean(),
    earlyInfection: z.boolean(),
    unconfirmedPositive: z.boolean(),
    supplementalResult: z.enum(["pending", "negative", "positive", "not-applicable"]),
    hivType: z.enum(["hiv-1", "hiv-2", "hiv-1-and-hiv-2"]),
    gestationalAgeWeeks: decimalString("45", "Gestational age"),
    birthWeightKg: decimalString("15", "Birth weight"),
    currentWeightKg: decimalString("15", "Current weight"),
    postnatalAgeDays: integerString("365", "Postnatal age"),
    route: z.enum(["oral", "intravenous"]),
    birthNat: z.enum(["not-done", "negative", "positive"]),
    breastfeeding: z.boolean(),
  })
  .superRefine((value, context) => {
    if (isBelow(value.gestationalAgeWeeks, "22")) {
      context.addIssue({ code: "custom", message: "Gestational age is below the range this engine accepts." });
    }
    if (isBelow(value.birthWeightKg, "0.3") || isBelow(value.currentWeightKg, "0.3")) {
      context.addIssue({ code: "custom", message: "Weight is below the range this engine accepts." });
    }
    if (value.earlyInfection && value.unconfirmedPositive) {
      context.addIssue({
        code: "custom",
        message: "Early infection and an unconfirmed test are different scenarios.",
      });
    }
    if (value.unconfirmedPositive && value.supplementalResult === "not-applicable") {
      context.addIssue({ code: "custom", message: "An unconfirmed test needs a supplemental result." });
    }
    if (!value.unconfirmedPositive && value.supplementalResult !== "not-applicable") {
      context.addIssue({ code: "custom", message: "Supplemental result applies to an unconfirmed test." });
    }
    if (value.unconfirmedPositive && (value.maxRnaFrom20Weeks !== null || value.maxRnaLast4Weeks !== null)) {
      context.addIssue({ code: "custom", message: "RNA readings are not mixed into an unconfirmed test." });
    }
    if (value.unconfirmedPositive && value.presumedViremiaLast4Weeks) {
      context.addIssue({ code: "custom", message: "Presumed viremia is not mixed into an unconfirmed test." });
    }
  });

function isBelow(value: string, threshold: string): boolean {
  return isLessThan(value, threshold);
}

export type HivCase = z.infer<typeof hivCaseSchema>;

export const maternalArtSchema = z.object({
  naive: z.boolean(),
  cabLaPrep: z.enum(["yes", "no", "unknown"]),
});

export type MaternalArtInput = z.infer<typeof maternalArtSchema>;
