"use client";

import { useState } from "react";

import { Info } from "lucide-react";

import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { exportFhirBundle, type FhirSession } from "@/lib/exporters/fhirR4";
import { usePreferencesStore } from "@/stores/preferences/preferences-provider";

import { useCdsVault } from "./cds-vault-store";
import { getPathway, getStep } from "./placeholder-pathways";

function fhirSession(state: ReturnType<typeof useCdsVault.getState>): FhirSession {
  return {
    sessionId: state.sessionId,
    updatedAt: state.updatedAt,
    weightGrams: state.weightGrams,
    pathwayId: state.pathwayId,
    selection: state.selection,
    stepTitles: {
      hiv: getStep(getPathway("hiv"), state.selection.hiv)?.title,
      syphilis: getStep(getPathway("syphilis"), state.selection.syphilis)?.title,
      hbv: getStep(getPathway("hbv"), state.selection.hbv)?.title,
    },
  };
}

export function CdsDisclaimerHeader() {
  const hydrated = useCdsVault((state) => state.hydrated);
  const wipe = useCdsVault((state) => state.wipe);
  const resetPreferences = usePreferencesStore((state) => state.resetPreferences);
  const [announcement, setAnnouncement] = useState("");

  function handleWipe() {
    wipe();
    resetPreferences();
    setAnnouncement("");
    window.requestAnimationFrame(() => {
      setAnnouncement("Local vault and display preferences wiped.");
    });
  }

  function handleExport() {
    const state = useCdsVault.getState();
    const bundle = exportFhirBundle({ session: fhirSession(state) });
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: "application/fhir+json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `triple-elimination-${state.sessionId}.fhir.json`;
    link.rel = "noopener";
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setAnnouncement("");
    window.requestAnimationFrame(() => {
      setAnnouncement("FHIR R4 bundle downloaded.");
    });
  }

  return (
    <div className="border-b px-4 py-3 md:px-6">
      <Alert className="pr-3 sm:pr-80">
        <Info />
        <AlertTitle>Clinical decision support</AlertTitle>
        <AlertDescription>
          Decision-support aid only. It does not replace clinical judgment, and this page does not prescribe. Infant
          weight, selected steps, and display preferences stay in this browser until you wipe the local vault.
        </AlertDescription>
        <AlertAction className="static col-span-2 mt-2 flex gap-2 sm:absolute sm:top-2 sm:right-2 sm:mt-0">
          <Button
            disabled={!hydrated}
            id="export-fhir"
            onClick={handleExport}
            size="sm"
            type="button"
            variant="outline"
          >
            Export FHIR
          </Button>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button size="sm" type="button" variant="destructive">
                Wipe Local Vault
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Wipe local vault?</AlertDialogTitle>
                <AlertDialogDescription>
                  This removes the infant weight and selected steps stored in this browser, and clears display
                  preferences saved in this browser.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={handleWipe} variant="destructive">
                  Wipe vault
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </AlertAction>
      </Alert>
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </div>
  );
}
