"use client";

import { useEffect, useMemo } from "react";

import { Background, Controls, type NodeMouseHandler, ReactFlow, ReactFlowProvider, useReactFlow } from "@xyflow/react";

import "@xyflow/react/dist/style.css";
import "./pathway-canvas.css";

import { usePreferencesStore } from "@/stores/preferences/preferences-provider";

import { useCdsVault } from "./cds-vault-store";
import { buildPathwayGraph, type PathwayFlowNode } from "./layout-graph";
import { PlaceholderPathwayNode } from "./placeholder-pathway-node";
import { contextualNodeIds, getPathway, type PathwayId } from "./placeholder-pathways";

const nodeTypes = { pathway: PlaceholderPathwayNode };

function ignoreGraphChanges() {
  return undefined;
}

export function DagrePathwayView({ pathwayId }: { pathwayId: PathwayId }) {
  return (
    <ReactFlowProvider>
      <DagrePathwayViewInner pathwayId={pathwayId} />
    </ReactFlowProvider>
  );
}

function DagrePathwayViewInner({ pathwayId }: { pathwayId: PathwayId }) {
  const pathway = getPathway(pathwayId);
  const graph = useMemo(() => buildPathwayGraph(pathway), [pathway]);
  const selectedId = useCdsVault((state) => state.selection[pathwayId]);
  const focusNonce = useCdsVault((state) => state.focusNonce);
  const selectStep = useCdsVault((state) => state.selectStep);
  const setCitationOpen = useCdsVault((state) => state.setCitationOpen);
  const setLockNotice = useCdsVault((state) => state.setLockNotice);
  const colorMode = usePreferencesStore((state) => state.resolvedThemeMode);
  const { fitView } = useReactFlow();

  const nodes = useMemo(
    () => graph.nodes.map((node) => ({ ...node, selected: node.id === selectedId })),
    [graph.nodes, selectedId],
  );

  useEffect(() => {
    if (focusNonce < 0) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const frame = window.requestAnimationFrame(() => {
      void fitView({
        nodes: contextualNodeIds(pathway, selectedId).map((id) => ({ id })),
        duration: reduceMotion ? 0 : 400,
        padding: 0.4,
        maxZoom: 1.35,
        minZoom: 0.4,
      });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [fitView, focusNonce, pathway, selectedId]);

  const onNodeClick: NodeMouseHandler<PathwayFlowNode> = (_event, node) => {
    if (node.data.status === "locked") {
      setLockNotice(`${node.data.title} stays locked until the active step is complete.`);
      return;
    }
    selectStep(pathwayId, node.id);
    setCitationOpen(true);
  };

  return (
    <section aria-label={`${pathway.title} pathway`} className="pathway-canvas relative flex min-h-0 flex-1">
      <ReactFlow
        className="h-full w-full"
        deleteKeyCode={null}
        edges={graph.edges}
        edgesReconnectable={false}
        elementsSelectable
        forceColorMode={colorMode}
        maxZoom={2}
        minZoom={0.2}
        nodes={nodes}
        nodesConnectable={false}
        nodesDraggable={false}
        nodeTypes={nodeTypes}
        onEdgesChange={ignoreGraphChanges}
        onNodeClick={onNodeClick}
        onNodesChange={ignoreGraphChanges}
        proOptions={{ hideAttribution: false }}
        selectionOnDrag={false}
        style={{ backgroundColor: "var(--background)" }}
      >
        <Background gap={20} />
        <Controls showInteractive={false} />
      </ReactFlow>
    </section>
  );
}
