import { Check, CircleDot, Lock, type LucideIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";

import type { NodeStatus } from "./placeholder-pathways";

const STATUS_PRESENTATION: Record<
  NodeStatus,
  { label: string; icon: LucideIcon; variant: "secondary" | "default" | "outline" }
> = {
  completed: { label: "Completed", icon: Check, variant: "secondary" },
  active: { label: "Active", icon: CircleDot, variant: "default" },
  locked: { label: "Locked", icon: Lock, variant: "outline" },
};

export function StepStatusBadge({ status }: { status: NodeStatus }) {
  const presentation = STATUS_PRESENTATION[status];
  const Icon = presentation.icon;

  return (
    <Badge variant={presentation.variant}>
      <Icon aria-hidden="true" data-icon="inline-start" />
      {presentation.label}
    </Badge>
  );
}
