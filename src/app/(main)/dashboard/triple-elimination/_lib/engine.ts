import { type Choice, emptyContext, type Pathway, type PathwayContext, stepById } from "./types";

export function walk(pathway: Pathway, answers: Record<string, string>): string[] {
  const ids: string[] = [];
  const seen = new Set<string>();
  let id: string | undefined = pathway.entry;

  while (id && !seen.has(id)) {
    seen.add(id);
    ids.push(id);
    const step = stepById(pathway, id);
    if (!step) break;
    const value: string | undefined = answers[id];
    if (value === undefined) break;
    const choice: Choice | undefined = step.choices.find((item) => item.id === value);
    if (!choice) break;
    id = choice.next;
  }

  return ids;
}

export function currentStepId(pathway: Pathway, answers: Record<string, string>): string {
  const ids = walk(pathway, answers);
  return ids[ids.length - 1] ?? pathway.entry;
}

export function descendantIds(pathway: Pathway, origin: string): Set<string> {
  const found = new Set<string>();
  const queue = [origin];

  while (queue.length > 0) {
    const id = queue.shift();
    if (!id || found.has(id)) continue;
    found.add(id);
    const step = stepById(pathway, id);
    if (!step) continue;
    for (const choice of step.choices) {
      if (!found.has(choice.next)) queue.push(choice.next);
    }
  }

  return found;
}

export function reviseContext(
  pathway: Pathway,
  context: PathwayContext,
  stepId: string,
  value: string,
): PathwayContext {
  const step = stepById(pathway, stepId);
  if (!step?.choices.some((choice) => choice.id === value)) return context;
  if (context.answers[stepId] === undefined) return context;
  if (context.answers[stepId] === value) {
    return { ...context, clearedStepIds: [], revisedStepId: null };
  }

  const walked = walk(pathway, context.answers);
  const index = walked.indexOf(stepId);
  if (index < 0) return context;

  const answers: Record<string, string> = {};
  for (const id of walked.slice(0, index)) {
    const previous = context.answers[id];
    if (previous !== undefined) answers[id] = previous;
  }
  answers[stepId] = value;

  const clearedStepIds = Object.keys(context.answers).filter(
    (id) => id !== stepId && answers[id] !== context.answers[id],
  );

  return { answers, clearedStepIds, revisedStepId: stepId };
}

export function resetContext(): PathwayContext {
  return emptyContext;
}
