import { z } from "zod";

import { decimalString, integerString, plainInteger } from "@/lib/engines/decimal";

export const benzathineProducts = ["bicillin-la", "bicillin-cr", "aqueous-crystalline"] as const;

export const doseSchema = z.object({
  day: integerString("400", "Dose day"),
  millionUnits: decimalString("30", "Million units"),
  product: z.enum(benzathineProducts),
});

export type BenzathineDose = z.infer<typeof doseSchema>;

const sharedShape = {
  penicillinAllergy: z.boolean(),
  desensitized: z.boolean(),
  lossAfter20Weeks: z.boolean(),
  pregnancyEndDay: z.union([
    z.string().regex(plainInteger, "Enter the pregnancy end day as a whole number."),
    z.null(),
  ]),
};

export const syphilisCaseSchema = z.discriminatedUnion("stage", [
  z.object({
    stage: z.literal("early"),
    doses: z.array(doseSchema).min(1, "Enter at least one dose.").max(8, "Enter eight doses or fewer."),
    ...sharedShape,
  }),
  z.object({
    stage: z.literal("late"),
    doses: z.array(doseSchema).min(1, "Enter at least one dose.").max(8, "Enter eight doses or fewer."),
    ...sharedShape,
  }),
  z.object({
    stage: z.literal("neuro"),
    product: z.enum(benzathineProducts),
    millionUnitsPerDay: decimalString("30", "Million units per day"),
    durationDays: integerString("30", "Duration days"),
    courseStartDay: integerString("400", "Course start day"),
    ...sharedShape,
  }),
]);

export type SyphilisCase = z.infer<typeof syphilisCaseSchema>;
export type EarlyCase = Extract<SyphilisCase, { stage: "early" }>;
export type LateCase = Extract<SyphilisCase, { stage: "late" }>;
export type NeuroCase = Extract<SyphilisCase, { stage: "neuro" }>;
