export function doseConfirmationKey(input: {
  epoch: number;
  weightGrams: number | null;
  answers: Record<string, string>;
}): string {
  const answers = Object.keys(input.answers)
    .sort()
    .map((key) => `${key}=${input.answers[key]}`)
    .join("&");
  return `${input.epoch}:${input.weightGrams ?? "none"}:${answers}`;
}
