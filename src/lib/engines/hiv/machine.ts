import { assign, createActor, setup } from "xstate";

import { type EngineFailure, failure, zodFailure } from "@/lib/engines/result";

import { buildHivPlan, type HivPlan } from "./plan";
import { type HivScenarioId, hivScenarioIds } from "./scenario";
import { type HivCase, hivCaseSchema } from "./schema";

type HivContext = {
  plan: HivPlan | null;
  scenario: HivScenarioId | null;
};

type HivEvent = { type: "ASSESS"; facts: HivCase };

const scenarioStates = Object.fromEntries(hivScenarioIds.map((id) => [id, {}]));

export const hivMachine = setup({
  types: {
    context: {} as HivContext,
    events: {} as HivEvent,
  },
  guards: Object.fromEntries(
    hivScenarioIds.map((id) => [id, ({ context }: { context: HivContext }) => context.scenario === id]),
  ),
  actions: {
    storePlan: assign(({ event }) => {
      if (event.type !== "ASSESS") return {};
      const plan = buildHivPlan(event.facts);
      return { plan, scenario: plan.scenario };
    }),
  },
}).createMachine({
  id: "hiv-scenario",
  initial: "idle",
  context: { plan: null, scenario: null },
  states: {
    idle: {
      on: {
        ASSESS: { actions: "storePlan", target: "decide" },
      },
    },
    decide: {
      always: hivScenarioIds.map((id) => ({ guard: id, target: id })),
    },
    ...scenarioStates,
  },
});

export function evaluateHiv(input: unknown): (HivPlan & { state: HivScenarioId }) | EngineFailure {
  const parsed = hivCaseSchema.safeParse(input);
  if (!parsed.success) return zodFailure(parsed.error);
  const actor = createActor(hivMachine).start();
  actor.send({ type: "ASSESS", facts: parsed.data });
  const snapshot = actor.getSnapshot();
  if (!snapshot.context.plan || snapshot.context.scenario === null) {
    return failure(["HIV machine did not produce a plan."]);
  }
  if (String(snapshot.value) !== snapshot.context.plan.scenario) {
    return failure(["HIV machine state disagreed with the scenario."]);
  }
  return { ...snapshot.context.plan, state: snapshot.context.scenario };
}
