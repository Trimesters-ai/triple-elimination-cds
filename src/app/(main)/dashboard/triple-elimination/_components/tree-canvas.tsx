"use client";

import { useEffect } from "react";

import {
  Background,
  Controls,
  type Edge,
  type Node,
  type NodeMouseHandler,
  Panel,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  useViewportStore,
} from "@xyflow/react";

import "@xyflow/react/dist/style.css";
import "./pathway-canvas.css";

import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { usePreferencesStore } from "@/stores/preferences/preferences-provider";

import { type PathwayNodeData, pathwayProgressLabel } from "../_lib/project";
import { PathwayNode } from "./pathway-node";

const nodeTypes = { pathway: PathwayNode };

export function TreeCanvas({
  currentId,
  edges,
  nodes,
  title,
}: {
  currentId: string;
  edges: Edge[];
  nodes: Node<PathwayNodeData>[];
  title: string;
}) {
  return (
    <ReactFlowProvider>
      <TreeCanvasInner currentId={currentId} edges={edges} nodes={nodes} title={title} />
    </ReactFlowProvider>
  );
}

function TreeCanvasInner({
  currentId,
  edges,
  nodes,
  title,
}: {
  currentId: string;
  edges: Edge[];
  nodes: Node<PathwayNodeData>[];
  title: string;
}) {
  const colorMode = usePreferencesStore((state) => state.resolvedThemeMode);
  const { fitView } = useReactFlow();

  useEffect(() => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const focus = nodes.filter(
      (node) => node.data.status === "here" || node.data.status === "passed" || node.data.editing,
    );
    const fitPathway = (animate: boolean) => {
      void fitView({
        duration: animate && !reduceMotion ? 200 : 0,
        maxZoom: 1.25,
        nodes: focus.length > 0 ? focus.map((node) => ({ id: node.id })) : [{ id: currentId }],
        padding: 0.28,
      });
    };
    const frame = requestAnimationFrame(() => fitPathway(true));
    const onResize = () => fitPathway(false);
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", onResize);
    };
  }, [currentId, fitView, nodes]);

  const onNodeClick: NodeMouseHandler<Node<PathwayNodeData>> = (event, node) => {
    if (event.target instanceof Element && event.target.closest("button, [data-pathway-ref]")) return;
    if (node.data.status === "passed") node.data.onEdit(node.data.stepId);
  };

  return (
    <section aria-label={`${title} pathway tree`} className="pathway-canvas relative h-full min-h-0 w-full">
      <ReactFlow
        className="h-full w-full"
        edges={edges}
        elementsSelectable={false}
        fitView
        forceColorMode={colorMode}
        maxZoom={1.5}
        minZoom={0.5}
        nodes={nodes}
        nodesConnectable={false}
        nodesDraggable={false}
        nodeTypes={nodeTypes}
        onNodeClick={onNodeClick}
        proOptions={{ hideAttribution: false }}
        style={{ backgroundColor: "var(--background)" }}
      >
        <Background gap={20} />
        <Controls showInteractive={false} />
        <Panel className="m-3" position="top-left">
          <CanvasToolbar currentId={currentId} nodes={nodes} />
        </Panel>
      </ReactFlow>
    </section>
  );
}

function CanvasToolbar({ currentId, nodes }: { currentId: string; nodes: Node<PathwayNodeData>[] }) {
  const zoom = useViewportStore((state) => state.transform[2]);
  const { fitView, zoomTo } = useReactFlow();

  return (
    <div className="pathway-toolbar border-foreground bg-card text-card-foreground flex max-w-[calc(100vw-2rem)] flex-wrap items-center gap-2 rounded-xl border px-2.5 py-1.5 shadow-sm">
      <p className="text-xs font-semibold whitespace-nowrap">{pathwayProgressLabel(nodes)}</p>
      <Slider
        aria-label="Zoom"
        className="w-28"
        max={1.5}
        min={0.5}
        onValueChange={(value) => {
          const next = value[0];
          if (next === undefined) return;
          void zoomTo(next);
        }}
        step={0.05}
        value={[zoom]}
      />
      <Button
        onClick={() => {
          const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
          void fitView({
            duration: reduceMotion ? 0 : 200,
            maxZoom: 1.25,
            nodes: [{ id: currentId }],
            padding: 0.4,
          });
        }}
        size="sm"
        type="button"
        variant="outline"
      >
        Fit Active Step
      </Button>
    </div>
  );
}
