import { type EdgeLabel, Graph, type GraphLabel, layout, type NodeLabel } from "@dagrejs/dagre";
import type { Edge, Node } from "@xyflow/react";

import type { NodeStatus, Pathway, PathwayId } from "./placeholder-pathways";

export const PATHWAY_NODE_WIDTH = 240;
export const PATHWAY_NODE_HEIGHT = 88;

export type PathwayNodeData = {
  title: string;
  summary: string;
  status: NodeStatus;
  pathwayId: PathwayId;
};

export type PathwayFlowNode = Node<PathwayNodeData, "pathway">;

export function buildPathwayGraph(pathway: Pathway): { nodes: PathwayFlowNode[]; edges: Edge[] } {
  const graph = new Graph<GraphLabel, NodeLabel, EdgeLabel>({ directed: true });
  graph.setGraph({ rankdir: "TB", nodesep: 48, ranksep: 72 });
  graph.setDefaultEdgeLabel(() => ({}));

  for (const step of pathway.steps) {
    graph.setNode(step.id, { width: PATHWAY_NODE_WIDTH, height: PATHWAY_NODE_HEIGHT });
  }

  const edges: Edge[] = [];
  for (let index = 0; index < pathway.steps.length - 1; index += 1) {
    const source = pathway.steps[index];
    const target = pathway.steps[index + 1];
    if (!source || !target) continue;

    graph.setEdge(source.id, target.id);
    edges.push({
      id: `${source.id}-${target.id}`,
      source: source.id,
      target: target.id,
      type: "smoothstep",
      animated: target.status === "active",
      style: target.status === "locked" ? { strokeDasharray: "5 4" } : undefined,
    });
  }

  layout(graph);

  const nodes: PathwayFlowNode[] = pathway.steps.map((step) => {
    const placed = graph.node(step.id);
    const locked = step.status === "locked";
    return {
      id: step.id,
      type: "pathway",
      position: {
        x: (placed.x ?? 0) - PATHWAY_NODE_WIDTH / 2,
        y: (placed.y ?? 0) - PATHWAY_NODE_HEIGHT / 2,
      },
      width: PATHWAY_NODE_WIDTH,
      height: PATHWAY_NODE_HEIGHT,
      data: {
        title: step.title,
        summary: step.summary,
        status: step.status,
        pathwayId: pathway.id,
      },
      draggable: false,
      connectable: false,
      selectable: !locked,
      focusable: true,
      deletable: false,
      ariaLabel: locked ? `${step.title}, locked` : step.title,
      domAttributes: locked ? { "aria-disabled": true } : undefined,
    };
  });

  return { nodes, edges };
}
