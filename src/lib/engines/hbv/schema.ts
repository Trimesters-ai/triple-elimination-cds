import { z } from "zod";

import { decimalString, isLessThan } from "@/lib/engines/decimal";

export const hbsAgValues = ["positive", "negative", "unknown"] as const;
export type HbsAg = (typeof hbsAgValues)[number];

export const birthDoseSchema = z
  .object({
    weightGrams: decimalString("8000", "Birth weight"),
    hbsag: z.enum(hbsAgValues),
  })
  .superRefine((value, context) => {
    if (isLessThan(value.weightGrams, "300")) {
      context.addIssue({ code: "custom", message: "Birth weight is below the range this engine accepts." });
    }
  });

export type BirthDoseInput = z.infer<typeof birthDoseSchema>;

const dnaReading = z.object({ iuPerMl: decimalString("1000000000", "HBV DNA") });

export const maternalHbvSchema = z
  .object({
    hbsag: z.enum(["missing", "negative", "positive"]),
    gestationalAgeWeeks: z.union([decimalString("45", "Gestational age"), z.null()]),
    atBirth: z.boolean(),
    admission: z.enum(["no", "before-admission", "this-birth"]).nullable(),
    admissionResult: z.enum(["positive", "negative"]).nullable(),
    dna: z.union([z.literal("missing"), z.literal("unavailable"), dnaReading]).nullable(),
    hbeag: z.enum(["positive", "negative", "unavailable"]).nullable(),
  })
  .superRefine((value, context) => {
    if (value.gestationalAgeWeeks !== null && isLessThan(value.gestationalAgeWeeks, "4")) {
      context.addIssue({ code: "custom", message: "Gestational age is below the range this engine accepts." });
    }
  });

export type MaternalHbvInput = z.infer<typeof maternalHbvSchema>;
