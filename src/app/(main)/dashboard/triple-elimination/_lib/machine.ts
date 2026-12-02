import { assign, setup } from "xstate";

import { currentStepId, resetContext, reviseContext } from "./engine";
import { emptyContext, type Pathway, type PathwayContext, type PathwayEvent } from "./types";

export function createPathwayMachine(pathway: Pathway) {
  const questionStates = () => {
    const states: Record<string, object> = {
      routing: {
        always: pathway.steps.map((step) => ({
          guard: ({ context }: { context: PathwayContext }) => currentStepId(pathway, context.answers) === step.id,
          target: step.id,
        })),
      },
    };

    for (const step of pathway.steps) {
      if (step.choices.length === 0) {
        states[step.id] = {};
        continue;
      }

      states[step.id] = {
        on: {
          ANSWER: step.choices.map((choice) => ({
            guard: ({ event }: { event: PathwayEvent }) =>
              event.type === "ANSWER" && event.stepId === step.id && event.value === choice.id,
            actions: "recordAnswer",
            target: choice.next,
          })),
        },
      };
    }

    return states;
  };

  return setup({
    types: {
      context: {} as PathwayContext,
      events: {} as PathwayEvent,
    },
    actions: {
      recordAnswer: assign(({ context, event }) => {
        if (event.type !== "ANSWER") return {};
        return {
          answers: { ...context.answers, [event.stepId]: event.value },
          clearedStepIds: [],
          revisedStepId: null,
        };
      }),
      reviseAnswer: assign(({ context, event }) => {
        if (event.type !== "REVISE") return {};
        return reviseContext(pathway, context, event.stepId, event.value);
      }),
      resetAnswers: assign(() => resetContext()),
    },
  }).createMachine({
    id: pathway.id,
    initial: "routing",
    context: emptyContext,
    on: {
      RESET: { actions: "resetAnswers", target: ".routing" },
      REVISE: { actions: "reviseAnswer", target: ".routing" },
    },
    states: questionStates(),
  });
}
