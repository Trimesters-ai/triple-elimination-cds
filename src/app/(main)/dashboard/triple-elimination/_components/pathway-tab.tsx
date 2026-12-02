"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import { useMachine } from "@xstate/react";

import { pathwayMachines } from "../_lib/machines";
import { projectPathway } from "../_lib/project";
import { type Pathway, stepById, stepText } from "../_lib/types";
import { useCdsVault } from "./cds-vault-store";
import { DockedCards } from "./docked-cards";
import { TreeCanvas } from "./tree-canvas";

export function PathwayTab({ active, pathway }: { active: boolean; pathway: Pathway }) {
  const [snapshot, send] = useMachine(pathwayMachines[pathway.id]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const setLiveCitation = useCdsVault((state) => state.setLiveCitation);
  const onEdit = useCallback((stepId: string) => {
    setEditingId((current) => (current === stepId ? null : stepId));
  }, []);
  const projection = useMemo(
    () => projectPathway(pathway, snapshot.context, editingId, onEdit),
    [editingId, onEdit, pathway, snapshot.context],
  );

  useEffect(() => {
    if (editingId && snapshot.context.answers[editingId] === undefined) setEditingId(null);
  }, [editingId, snapshot.context.answers]);

  useEffect(() => {
    if (!active) return;
    const step = stepById(pathway, editingId ?? projection.currentId);
    if (!step) return;
    setLiveCitation({
      note: stepText(step, snapshot.context.answers),
      pathwayId: pathway.id,
      prompt: step.prompt,
      stepId: step.id,
      title: step.label,
    });
  }, [active, editingId, pathway, projection.currentId, setLiveCitation, snapshot.context.answers]);

  if (!active) return null;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="relative min-h-0 flex-1">
        <TreeCanvas
          currentId={projection.currentId}
          edges={projection.edges}
          nodes={projection.nodes}
          title={pathway.title}
        />
      </div>
      <DockedCards
        context={snapshot.context}
        currentId={projection.currentId}
        editingId={editingId}
        onAnswer={(stepId, value) => {
          send({ type: "ANSWER", stepId, value });
          setEditingId(null);
        }}
        onClearEdit={() => setEditingId(null)}
        onEdit={onEdit}
        onReset={() => {
          send({ type: "RESET" });
          setEditingId(null);
        }}
        onRevise={(stepId, value) => {
          send({ type: "REVISE", stepId, value });
          setEditingId(null);
        }}
        pathway={pathway}
      />
    </div>
  );
}
