"use client";

import { useEffect } from "react";

import { CdsDisclaimerHeader } from "./cds-disclaimer-header";
import { CdsPathwayTabs } from "./cds-pathway-tabs";
import { useCdsVault } from "./cds-vault-store";
import { CitationPanel } from "./citation-panel";
import { InfantBaselineBar } from "./infant-baseline-bar";

export function CdsShell() {
  const hydrate = useCdsVault((state) => state.hydrate);
  const hydrated = useCdsVault((state) => state.hydrated);
  const lockNotice = useCdsVault((state) => state.lockNotice);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  return (
    <div
      className="flex h-[calc(100svh-var(--dashboard-header-height))] min-h-0 min-w-0 flex-col overflow-hidden"
      data-cds-hydrated={hydrated ? "true" : "false"}
      data-content-padding="false"
    >
      <CdsDisclaimerHeader />
      <InfantBaselineBar />
      <CdsPathwayTabs />
      <CitationPanel />
      <p aria-live="polite" className="sr-only">
        {lockNotice}
      </p>
    </div>
  );
}
