import { assign, createActor, setup } from "xstate";

import { type EngineFailure, failure, zodFailure } from "@/lib/engines/result";

import { type BirthDosePlan, type BirthWeightBand, buildBirthDosePlan } from "./birth-dose";
import { birthDoseSchema, type HbsAg } from "./schema";

export const birthDoseStates = [
  "under-positive",
  "under-negative",
  "under-unknown",
  "at-least-positive",
  "at-least-negative",
  "at-least-unknown",
] as const;

export type BirthDoseState = (typeof birthDoseStates)[number];

type BirthContext = {
  weightGrams: string | null;
  hbsag: HbsAg | null;
  plan: BirthDosePlan | null;
};

type BirthEvent = { type: "SET_WEIGHT"; grams: string } | { type: "SET_HBSAG"; hbsag: HbsAg };

export function birthDoseState(band: BirthWeightBand, hbsag: HbsAg): BirthDoseState {
  const weight = band === "under-2000-g" ? "under" : "at-least";
  return `${weight}-${hbsag}`;
}

function planFrom(context: BirthContext): BirthDosePlan | null {
  if (context.weightGrams === null || context.hbsag === null) return null;
  return buildBirthDosePlan(context.weightGrams, context.hbsag);
}

const leafStates = Object.fromEntries(
  birthDoseStates.map((id) => [
    id,
    {
      entry: assign(({ context }: { context: BirthContext }) => ({ plan: planFrom(context) })),
    },
  ]),
);

export const birthDoseMachine = setup({
  types: {
    context: {} as BirthContext,
    events: {} as BirthEvent,
  },
  guards: Object.fromEntries(
    birthDoseStates.map((id) => [
      id,
      ({ context }: { context: BirthContext }) => {
        const plan = planFrom(context);
        return plan !== null && birthDoseState(plan.birthWeightBand, plan.maternalHbsAg) === id;
      },
    ]),
  ),
  actions: {
    setWeight: assign(({ event }) => {
      if (event.type !== "SET_WEIGHT") return {};
      return { weightGrams: event.grams, plan: null };
    }),
    setHbsAg: assign(({ event }) => {
      if (event.type !== "SET_HBSAG") return {};
      return { hbsag: event.hbsag, plan: null };
    }),
  },
}).createMachine({
  id: "hbv-birth-dose",
  initial: "pending",
  context: { weightGrams: null, hbsag: null, plan: null },
  states: {
    pending: {
      on: {
        SET_WEIGHT: { actions: "setWeight", target: "decide" },
        SET_HBSAG: { actions: "setHbsAg", target: "decide" },
      },
    },
    decide: {
      always: [...birthDoseStates.map((id) => ({ guard: id, target: id })), { target: "pending" }],
    },
    ...leafStates,
  },
});

export function planBirthDose(input: unknown): (BirthDosePlan & { ok: true; state: BirthDoseState }) | EngineFailure {
  const parsed = birthDoseSchema.safeParse(input);
  if (!parsed.success) return zodFailure(parsed.error);
  const actor = createActor(birthDoseMachine).start();
  actor.send({ type: "SET_WEIGHT", grams: parsed.data.weightGrams });
  actor.send({ type: "SET_HBSAG", hbsag: parsed.data.hbsag });
  const snapshot = actor.getSnapshot();
  if (!snapshot.context.plan) return failure(["HBV birth-dose machine did not produce a plan."]);
  const state = birthDoseState(snapshot.context.plan.birthWeightBand, snapshot.context.plan.maternalHbsAg);
  if (String(snapshot.value) !== state)
    return failure(["HBV birth-dose machine state disagreed with the weight band."]);
  return { ok: true, ...snapshot.context.plan, state };
}
