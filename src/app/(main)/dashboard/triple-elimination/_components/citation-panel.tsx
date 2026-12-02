"use client";

import { useEffect, useState } from "react";

import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useIsMobile } from "@/hooks/use-mobile";

import { pathways } from "../_lib/pathways";
import { stepById, stepText } from "../_lib/types";
import { useCdsVault } from "./cds-vault-store";

function CitationBody({ note }: { note: string }) {
  return (
    <div className="flex flex-col gap-4 overflow-y-auto px-4 pb-4">
      <p className="text-sm leading-relaxed">{note}</p>
      <p className="text-muted-foreground text-xs">
        This is the published line for the open step. This page does not prescribe.
      </p>
    </div>
  );
}

export function CitationPanel() {
  const isMobile = useIsMobile();
  const [ready, setReady] = useState(false);
  const open = useCdsVault((state) => state.citationOpen);
  const setCitationOpen = useCdsVault((state) => state.setCitationOpen);
  const pathwayId = useCdsVault((state) => state.pathwayId);
  const liveCitation = useCdsVault((state) => state.liveCitation);
  const pathway = pathways.find((item) => item.id === pathwayId) ?? pathways[0];
  const cited = liveCitation?.pathwayId === pathway.id ? liveCitation : null;
  const step = stepById(pathway, cited?.stepId ?? pathway.entry) ?? pathway.steps[0];

  useEffect(() => {
    setReady(true);
  }, []);

  if (!ready || !step) return null;

  const note = cited?.stepId === step.id ? cited.note : stepText(step, {});
  const description = `${pathway.title} pathway`;

  if (isMobile) {
    return (
      <Drawer onOpenChange={setCitationOpen} open={open}>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>{step.label}</DrawerTitle>
            <DrawerDescription>{cited?.prompt ?? step.prompt}</DrawerDescription>
          </DrawerHeader>
          <CitationBody note={note} />
          <p className="sr-only">{description}</p>
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Sheet onOpenChange={setCitationOpen} open={open}>
      <SheetContent className="data-[side=right]:sm:max-w-md" side="right">
        <SheetHeader>
          <SheetTitle>{step.label}</SheetTitle>
          <SheetDescription>
            {description}. {cited?.prompt ?? step.prompt}
          </SheetDescription>
        </SheetHeader>
        <CitationBody note={note} />
      </SheetContent>
    </Sheet>
  );
}
