import { type Edge, MarkerType, type Node } from "@xyflow/react";

import { currentStepId, descendantIds, walk } from "./engine";
import {
  type DyadSubject,
  type NodeStatus,
  type Pathway,
  type PathwayContext,
  type PathwayIcon,
  stepById,
  stepText,
} from "./types";

export interface PathwayNodeData extends Record<string, unknown> {
  stepId: string;
  subject: DyadSubject;
  label: string;
  explain: string;
  icon: PathwayIcon;
  status: NodeStatus;
  editing: boolean;
  outcome: boolean;
  recordedAnswer: string | null;
  onEdit: (stepId: string) => void;
}

const trajectoryStroke = "var(--foreground)";
const mutedStroke = "var(--muted-foreground)";

function edgeStyle(trajectory: boolean, ruledOut: boolean) {
  if (trajectory) return { stroke: trajectoryStroke, strokeWidth: 3 };
  if (ruledOut) return { stroke: mutedStroke, strokeWidth: 1.5, strokeDasharray: "5 5" };
  return { stroke: mutedStroke, strokeWidth: 1.5 };
}

function nodeStatus(id: string, currentId: string, passed: Set<string>, ahead: Set<string>): NodeStatus {
  if (id === currentId) return "here";
  if (passed.has(id)) return "passed";
  if (ahead.has(id)) return "ahead";
  return "not-this-path";
}

export function pathwayProgressLabel(nodes: Array<Pick<Node<PathwayNodeData>, "data">>): string {
  const completed = nodes.filter((node) => node.data.status === "passed").length;
  const here = nodes.find((node) => node.data.status === "here");
  if (here?.data.outcome) return `Pathway Complete · ${completed} Steps Verified`;
  return `Step ${completed + 1} · ${completed} Completed`;
}

const columnGap = 280;
const rowGap = 176;

export function projectPathway(
  pathway: Pathway,
  context: PathwayContext,
  editingId: string | null,
  onEdit: (stepId: string) => void,
): { nodes: Node<PathwayNodeData>[]; edges: Edge[]; currentId: string } {
  const currentId = currentStepId(pathway, context.answers);
  const passed = new Set(walk(pathway, context.answers).filter((id) => id !== currentId));
  const ahead = descendantIds(pathway, currentId);
  const depth = new Map<string, number>();
  const queue: Array<{ id: string; distance: number }> = [{ id: pathway.entry, distance: 0 }];

  while (queue.length > 0) {
    const item = queue.shift();
    if (!item) break;
    const previous = depth.get(item.id);
    if (previous !== undefined && previous <= item.distance) continue;
    depth.set(item.id, item.distance);
    const step = stepById(pathway, item.id);
    if (!step) continue;
    for (const choice of step.choices) queue.push({ id: choice.next, distance: item.distance + 1 });
  }

  const columns = new Map<number, string[]>();
  for (const step of pathway.steps) {
    const distance = depth.get(step.id) ?? 0;
    const column = columns.get(distance) ?? [];
    column.push(step.id);
    columns.set(distance, column);
  }

  const nodes: Node<PathwayNodeData>[] = [];
  const statusById = new Map<string, NodeStatus>();
  for (const [distance, ids] of columns) {
    ids.forEach((id, index) => {
      const step = stepById(pathway, id);
      if (!step) return;
      const status = nodeStatus(id, currentId, passed, ahead);
      const selected = step.choices.find((choice) => choice.id === context.answers[id]);
      const locked = status === "ahead";
      const history = step.subject === "maternal" ? "maternal perinatal history" : "newborn evaluation and dosing";
      statusById.set(id, status);
      nodes.push({
        id,
        type: "pathway",
        position: { x: distance * columnGap, y: index * rowGap },
        data: {
          stepId: id,
          subject: step.subject,
          label: step.label,
          explain: stepText(step, context.answers),
          icon: step.icon,
          status,
          editing: editingId === id,
          outcome: step.choices.length === 0,
          recordedAnswer: status === "passed" && selected ? `${step.label}: ${selected.label}` : null,
          onEdit,
        },
        draggable: false,
        selectable: status === "passed",
        focusable: true,
        ariaLabel: locked ? `${step.label}, ${history}, locked` : `${step.label}, ${history}`,
        domAttributes: locked ? { "aria-disabled": true } : undefined,
      });
    });
  }

  const edges: Edge[] = [];
  for (const step of pathway.steps) {
    for (const choice of step.choices) {
      const chosen = context.answers[step.id] === choice.id;
      const sourceStatus = statusById.get(step.id);
      const targetStatus = statusById.get(choice.next);
      const trajectory = chosen && (targetStatus === "passed" || targetStatus === "here");
      const ruledOut = sourceStatus === "not-this-path" || targetStatus === "not-this-path";
      edges.push({
        id: `${step.id}:${choice.id}`,
        source: step.id,
        target: choice.next,
        type: "smoothstep",
        animated: chosen,
        style: edgeStyle(trajectory, ruledOut),
        markerEnd: trajectory
          ? { type: MarkerType.ArrowClosed, color: trajectoryStroke, width: 18, height: 18 }
          : undefined,
      });
    }
  }

  return { nodes, edges, currentId };
}
