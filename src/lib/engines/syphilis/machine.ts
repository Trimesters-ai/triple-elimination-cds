import { assign, createActor, setup } from "xstate";

import { type EngineFailure, failure, zodFailure } from "@/lib/engines/result";

import {
  foldLateDose,
  initialLateContext,
  type LateContext,
  type LatePlan,
  planEarly,
  planLate,
  planNeuro,
  sortDoses,
} from "./course";
import { type BenzathineDose, type SyphilisCase, syphilisCaseSchema } from "./schema";

export type LateEvent = { type: "RECORD_DOSE"; dose: BenzathineDose };

export const lateCourseMachine = setup({
  types: {
    context: {} as LateContext,
    events: {} as LateEvent,
  },
  guards: {
    completesCourse: ({ context, event }) => {
      if (event.type !== "RECORD_DOSE") return false;
      return foldLateDose(context, event.dose).series.length === 3;
    },
  },
  actions: {
    recordDose: assign(({ context, event }) => {
      if (event.type !== "RECORD_DOSE") return {};
      return foldLateDose(context, event.dose);
    }),
  },
}).createMachine({
  id: "syphilis-late-course",
  initial: "collecting",
  context: initialLateContext(),
  states: {
    collecting: {
      on: {
        RECORD_DOSE: [
          { guard: "completesCourse", actions: "recordDose", target: "complete" },
          { actions: "recordDose" },
        ],
      },
    },
    complete: {},
  },
});

export function runLateCourse(doses: BenzathineDose[]) {
  const actor = createActor(lateCourseMachine).start();
  for (const dose of doses) {
    actor.send({ type: "RECORD_DOSE", dose });
  }
  return actor.getSnapshot();
}

export type SyphilisSuccess = Exclude<
  ReturnType<typeof planEarly> | LatePlan | ReturnType<typeof planNeuro>,
  { ok: false }
>;

export function evaluateSyphilis(input: unknown): SyphilisSuccess | EngineFailure {
  const parsed = syphilisCaseSchema.safeParse(input);
  if (!parsed.success) return zodFailure(parsed.error);
  return evaluateParsed(parsed.data);
}

function evaluateParsed(input: SyphilisCase): SyphilisSuccess | EngineFailure {
  if (input.stage === "early") return planEarly(input);
  if (input.stage === "neuro") return planNeuro(input);

  if (input.penicillinAllergy && !input.desensitized) {
    return planLate(input, initialLateContext(), "collecting");
  }

  const snapshot = runLateCourse(sortDoses(input.doses));
  const state = snapshot.value === "complete" ? "complete" : "collecting";
  const plan = planLate(input, snapshot.context, state);
  if (plan.complete !== (snapshot.context.series.length === 3)) {
    return failure(["The late-course machine and the dose series disagreed."]);
  }
  return plan;
}
