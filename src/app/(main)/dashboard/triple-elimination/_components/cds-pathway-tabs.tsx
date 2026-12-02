"use client";

import { HivInd, Liver, SyphilisAlt } from "@healthicons/react";

import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

import { pathways } from "../_lib/pathways";
import type { PathwayId } from "../_lib/types";
import { useCdsVault } from "./cds-vault-store";
import { PathwayTab } from "./pathway-tab";

const tabIcons = {
  hiv: HivInd,
  syphilis: SyphilisAlt,
  hbv: Liver,
} as const;

function isPathwayId(value: string): value is PathwayId {
  return pathways.some((pathway) => pathway.id === value);
}

export function CdsPathwayTabs() {
  const pathwayId = useCdsVault((state) => state.pathwayId);
  const setPathway = useCdsVault((state) => state.setPathway);
  const epoch = useCdsVault((state) => state.epoch);
  const liveCitation = useCdsVault((state) => state.liveCitation);
  const setCitationOpen = useCdsVault((state) => state.setCitationOpen);
  const pathway = pathways.find((item) => item.id === pathwayId) ?? pathways[0];
  const citationTitle = liveCitation?.pathwayId === pathway.id ? liveCitation.title : pathway.steps[0]?.label;

  return (
    <Tabs
      className="min-h-0 flex-1 gap-0"
      onValueChange={(value) => {
        if (isPathwayId(value)) setPathway(value);
      }}
      value={pathwayId}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2 md:px-6">
        <TabsList className="max-w-full">
          {pathways.map((item) => {
            const Icon = tabIcons[item.id];
            return (
              <TabsTrigger key={item.id} value={item.id}>
                <Icon aria-hidden size={16} variant={item.id === pathwayId ? "filled" : "outline"} />
                {item.title}
              </TabsTrigger>
            );
          })}
        </TabsList>
        <Button
          aria-label={`Show citation for ${citationTitle ?? pathway.title}`}
          onClick={() => setCitationOpen(true)}
          size="sm"
          type="button"
          variant="outline"
        >
          Citation
        </Button>
      </div>
      {pathways.map((item) => (
        <TabsContent
          className="flex min-h-0 flex-1 flex-col data-[state=inactive]:hidden"
          forceMount
          key={item.id}
          value={item.id}
        >
          <PathwayTab active={item.id === pathwayId} key={epoch} pathway={item} />
        </TabsContent>
      ))}
    </Tabs>
  );
}
