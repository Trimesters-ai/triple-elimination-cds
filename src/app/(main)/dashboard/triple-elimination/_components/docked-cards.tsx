"use client";

import { useEffect, useRef } from "react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";

import { walk } from "../_lib/engine";
import { type Pathway, type PathwayContext, stepById, stepText } from "../_lib/types";
import { DnaGauge } from "./dna-gauge";
import { Explain } from "./explain";
import { MaternalContextCallout } from "./maternal-context-callout";
import { NewbornDoseCards } from "./newborn-dose-cards";
import { PathwaySymbol } from "./pathway-symbol";
import { SubjectBadge } from "./subject-badge";

const dnaSteps = new Set([
  "dna",
  "dna-later",
  "dna-below",
  "hbeag",
  "no-proxy",
  "timing",
  "later-tx",
  "tx-window",
  "tx-late",
  "tx-birth",
]);

export function DockedCards({
  context,
  currentId,
  editingId,
  onAnswer,
  onClearEdit,
  onEdit,
  onReset,
  onRevise,
  pathway,
}: {
  context: PathwayContext;
  currentId: string;
  editingId: string | null;
  onAnswer: (stepId: string, value: string) => void;
  onClearEdit: () => void;
  onEdit: (stepId: string) => void;
  onReset: () => void;
  onRevise: (stepId: string, value: string) => void;
  pathway: Pathway;
}) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const visibleId = editingId ?? currentId;
  const step = stepById(pathway, visibleId);
  const answeredIds = walk(pathway, context.answers).filter((id) => context.answers[id] !== undefined);
  const hasAnswers = answeredIds.length > 0;

  useEffect(() => {
    headingRef.current?.setAttribute("data-step", editingId ?? currentId);
    headingRef.current?.focus();
  }, [currentId, editingId]);

  if (!step) return null;

  const selected = context.answers[step.id];
  const revising = editingId !== null;
  const clearedLabels = context.clearedStepIds.map((id) => stepById(pathway, id)?.label ?? id);
  const revisedLabel = context.revisedStepId
    ? (stepById(pathway, context.revisedStepId)?.label ?? context.revisedStepId)
    : null;

  return (
    <section
      aria-labelledby="pathway-dock-heading"
      className="bg-background flex max-h-[46%] min-h-0 shrink-0 flex-col gap-3 overflow-y-auto border-t px-4 py-3 md:px-6"
      data-cleared-steps={context.clearedStepIds.join(" ")}
      data-current-step={currentId}
      data-editing-step={editingId ?? ""}
    >
      {clearedLabels.length > 0 ? (
        <Alert>
          <AlertTitle>Later answers were cleared</AlertTitle>
          <AlertDescription>
            {revisedLabel ? `Changing ${revisedLabel} cleared ` : "This change cleared "}
            {clearedLabels.join(", ")}. Those steps no longer count until they are answered again.
          </AlertDescription>
        </Alert>
      ) : null}
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1.4fr)_minmax(16rem,0.8fr)]">
        <Card data-subject={step.subject}>
          <CardHeader>
            <SubjectBadge subject={step.subject} />
            <div className="flex items-start gap-2">
              <Explain label={step.label} text={stepText(step, context.answers)}>
                <button
                  aria-label={`About ${step.label}`}
                  className="text-foreground hover:bg-muted focus-visible:ring-ring/50 rounded-lg p-0.5 outline-none focus-visible:ring-3"
                  type="button"
                >
                  <PathwaySymbol icon={step.icon} status={revising ? "passed" : "here"} />
                </button>
              </Explain>
              <div className="min-w-0">
                <CardTitle>
                  <h2
                    className="focus-visible:ring-ring/50 rounded-sm outline-none focus-visible:ring-3"
                    id="pathway-dock-heading"
                    ref={headingRef}
                    tabIndex={-1}
                  >
                    {revising ? `Change ${step.label}` : step.label}
                  </h2>
                </CardTitle>
                <CardDescription>{step.prompt}</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {step.choices.length === 0 ? (
              <p className="text-sm leading-relaxed">{stepText(step, context.answers)}</p>
            ) : (
              <fieldset className="flex flex-wrap gap-2 border-0 p-0">
                <legend className="sr-only">{step.prompt}</legend>
                {step.choices.map((choice) => (
                  <Button
                    aria-pressed={selected === choice.id}
                    className="h-auto min-h-8 text-left whitespace-normal"
                    data-choice={choice.id}
                    key={choice.id}
                    onClick={() => {
                      if (!revising) {
                        onAnswer(step.id, choice.id);
                        return;
                      }
                      if (selected === choice.id) onClearEdit();
                      else onRevise(step.id, choice.id);
                    }}
                    type="button"
                    variant={selected === choice.id ? "default" : "outline"}
                  >
                    {choice.label}
                  </Button>
                ))}
              </fieldset>
            )}
            {dnaSteps.has(step.id) ? <DnaGauge /> : null}
          </CardContent>
          {revising ? (
            <CardFooter>
              <Button onClick={onClearEdit} type="button" variant="outline">
                Cancel change
              </Button>
            </CardFooter>
          ) : null}
        </Card>
        <Card data-subject="maternal">
          <CardHeader>
            <SubjectBadge subject="maternal" />
            <CardTitle>Answers on this path</CardTitle>
            <CardDescription>
              {hasAnswers
                ? "Changing an earlier answer clears every answer after it."
                : "No answers yet. The first step is open on the tree."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {hasAnswers ? (
              <ul className="flex flex-col gap-2">
                {answeredIds.map((id) => {
                  const answered = stepById(pathway, id);
                  const choice = answered?.choices.find((item) => item.id === context.answers[id]);
                  if (!answered || !choice) return null;
                  const editing = editingId === id;
                  return (
                    <li className="flex items-center gap-2" key={id}>
                      <PathwaySymbol icon={answered.icon} status="passed" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium">{answered.label}</div>
                        <div className="text-muted-foreground truncate text-xs">{choice.label}</div>
                      </div>
                      <Button
                        aria-label={editing ? `Stop changing ${answered.label}` : `Change ${answered.label}`}
                        onClick={() => onEdit(id)}
                        size="sm"
                        type="button"
                        variant={editing ? "default" : "outline"}
                      >
                        {editing ? "Editing" : "Change"}
                      </Button>
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </CardContent>
          <CardFooter>
            <Button disabled={!hasAnswers} onClick={onReset} type="button" variant="outline">
              Reset {pathway.title}
            </Button>
          </CardFooter>
        </Card>
      </div>
      <MaternalContextCallout pathwayId={pathway.id} />
      <NewbornDoseCards answers={context.answers} pathwayId={pathway.id} />
    </section>
  );
}
