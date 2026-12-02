"use client";

import { Handle, type Node, type NodeProps, Position, useViewportStore } from "@xyflow/react";
import { cn } from "cn";
import { CheckCircle2, Lock, MinusCircle } from "lucide-react";

import type { PathwayNodeData } from "../_lib/project";
import { Explain } from "./explain";
import { PathwaySymbol } from "./pathway-symbol";
import { SubjectBadge } from "./subject-badge";

type PathwayFlowNode = Node<PathwayNodeData, "pathway">;

const statusClass: Record<PathwayNodeData["status"], string> = {
  here: "border-foreground bg-card text-card-foreground border-2 shadow-md ring-2 ring-foreground ring-offset-2 ring-offset-background",
  passed: "border-foreground bg-card text-card-foreground border-2 shadow-sm",
  ahead: "border-border bg-muted text-muted-foreground border",
  "not-this-path": "border-foreground/40 bg-card/40 text-muted-foreground border border-dashed opacity-40",
};

export function PathwayNode({ data }: NodeProps<PathwayFlowNode>) {
  const detailed = useViewportStore((state) => state.transform[2] >= 0.75);
  const locked = data.status === "ahead";

  return (
    <div
      aria-disabled={locked || undefined}
      className={cn(
        "pathway-node w-60 rounded-xl px-3 py-2",
        statusClass[data.status],
        data.editing && "ring-foreground ring-offset-background ring-2 ring-offset-2",
      )}
      data-status={data.status}
      data-subject={data.subject}
      data-zoom={detailed ? "in" : "out"}
    >
      <Handle className="opacity-0" position={Position.Left} type="target" />
      <SubjectBadge subject={data.subject} />
      <div className="mt-2 flex items-start gap-2">
        <PathwaySymbol icon={data.icon} status={data.status} />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex items-start gap-1">
            <div className="min-w-0 flex-1 text-sm leading-snug font-medium">{data.label}</div>
            <StatusIcon status={data.status} />
          </div>
          <StatusLabel status={data.status} />
          {data.status === "passed" && detailed && data.recordedAnswer ? (
            <span className="bg-foreground text-background inline-flex max-w-full rounded-full px-2 py-0.5 text-[11px] leading-snug font-medium break-words">
              {data.recordedAnswer}
            </span>
          ) : null}
          {data.status === "passed" && detailed ? (
            <button
              aria-label={`Edit ${data.label}`}
              className="nodrag nopan text-card-foreground focus-visible:ring-ring/50 w-fit text-xs underline-offset-2 outline-none hover:underline focus-visible:ring-3"
              onClick={(event) => {
                event.stopPropagation();
                data.onEdit(data.stepId);
              }}
              onPointerDown={(event) => event.stopPropagation()}
              type="button"
            >
              Edit
            </button>
          ) : null}
          <Explain label={data.label} text={data.explain}>
            <button
              aria-label={`Ref for ${data.label}`}
              className="nodrag nopan focus-visible:ring-ring/50 w-fit rounded-md px-0.5 text-xs text-current underline-offset-2 outline-none hover:underline focus-visible:ring-3"
              data-pathway-ref="true"
              onClick={(event) => {
                event.stopPropagation();
              }}
              onPointerDown={(event) => event.stopPropagation()}
              type="button"
            >
              Ref
            </button>
          </Explain>
        </div>
      </div>
      <Handle className="opacity-0" position={Position.Right} type="source" />
    </div>
  );
}

function StatusIcon({ status }: { status: PathwayNodeData["status"] }) {
  if (status === "passed") {
    return <CheckCircle2 aria-hidden className="fill-foreground stroke-card size-4 shrink-0" />;
  }
  if (status === "ahead") return <Lock aria-hidden className="size-4 shrink-0" />;
  if (status === "not-this-path") return <MinusCircle aria-hidden className="size-4 shrink-0" />;
  return null;
}

function StatusLabel({ status }: { status: PathwayNodeData["status"] }) {
  if (status === "here") return <div className="text-xs font-semibold">Active Step</div>;
  if (status === "ahead") {
    return (
      <span className="border-foreground/50 inline-flex w-fit rounded-full border px-1.5 py-0.5 text-[11px] leading-none font-medium">
        Preview
      </span>
    );
  }
  if (status === "not-this-path") return <div className="text-xs font-medium">Ruled Out</div>;
  return null;
}
