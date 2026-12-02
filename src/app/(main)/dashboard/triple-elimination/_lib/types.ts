export type PathwayId = "hiv" | "syphilis" | "hbv";

export type PathwayIcon =
  | "hiv"
  | "hiv-positive"
  | "hiv-test"
  | "syphilis"
  | "bacteria"
  | "liver"
  | "lab"
  | "medicine"
  | "syringe"
  | "calendar"
  | "pregnancy"
  | "pregnancy-late"
  | "boundary"
  | "blood"
  | "neuro"
  | "dna"
  | "chart";

export type NodeStatus = "here" | "passed" | "ahead" | "not-this-path";

export interface Choice {
  id: string;
  label: string;
  next: string;
}

export type DyadSubject = "maternal" | "newborn";

export interface Step {
  id: string;
  subject: DyadSubject;
  label: string;
  prompt: string;
  explain: string;
  icon: PathwayIcon;
  choices: Choice[];
  sentence?: (answers: Record<string, string>) => string;
}

export interface Pathway {
  id: PathwayId;
  title: string;
  entry: string;
  steps: Step[];
}

export interface PathwayContext {
  answers: Record<string, string>;
  clearedStepIds: string[];
  revisedStepId: string | null;
}

export type PathwayEvent =
  | { type: "ANSWER"; stepId: string; value: string }
  | { type: "REVISE"; stepId: string; value: string }
  | { type: "RESET" };

export const emptyContext: PathwayContext = {
  answers: {},
  clearedStepIds: [],
  revisedStepId: null,
};

export function stepById(pathway: Pathway, stepId: string): Step | undefined {
  return pathway.steps.find((step) => step.id === stepId);
}

export function stepText(step: Step, answers: Record<string, string>): string {
  return step.sentence?.(answers) ?? step.explain;
}
