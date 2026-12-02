"use client";

import { useState } from "react";

import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import type { HbsAg } from "@/lib/engines/hbv/schema";
import { neonatalArvSafety } from "@/lib/engines/hiv/dosing";
import {
  newbornPenicillinPlan,
  singleDoseBenzathineWarning,
  singleDoseIndication,
  tenDayIndication,
  weightKgFromGrams,
} from "@/lib/engines/syphilis/newborn";

import { doseConfirmationKey } from "../_lib/dose-confirmation";
import { birthDoseForNewborn, birthDoseSafetyLines, decimalGrams, recordedMaternalHbsAg } from "../_lib/newborn-hbv";
import type { PathwayId } from "../_lib/types";
import { useCdsVault } from "./cds-vault-store";
import { SubjectBadge } from "./subject-badge";
import { formatNewbornDoseEcho } from "./weight-units";

const hbsAgChoices = [
  { id: "positive", label: "Positive" },
  { id: "negative", label: "Negative" },
  { id: "unknown", label: "Unknown" },
] as const satisfies ReadonlyArray<{ id: HbsAg; label: string }>;

function doseReady(pathwayId: PathwayId, penicillinReady: boolean, birthReady: boolean, weightReady: boolean): boolean {
  if (pathwayId === "syphilis") return penicillinReady;
  if (pathwayId === "hbv") return birthReady;
  return weightReady;
}

function formatUnits(units: string): string {
  const [whole, fraction] = units.split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return fraction ? `${grouped}.${fraction}` : grouped;
}

export function NewbornDoseCards({ answers, pathwayId }: { answers: Record<string, string>; pathwayId: PathwayId }) {
  const epoch = useCdsVault((state) => state.epoch);
  const weightGrams = useCdsVault((state) => state.weightGrams);
  return (
    <NewbornDoseCardsBody
      answers={answers}
      key={doseConfirmationKey({ epoch, weightGrams, answers })}
      pathwayId={pathwayId}
      weightGrams={weightGrams}
    />
  );
}

function NewbornDoseCardsBody({
  answers,
  pathwayId,
  weightGrams,
}: {
  answers: Record<string, string>;
  pathwayId: PathwayId;
  weightGrams: number | null;
}) {
  const recorded = recordedMaternalHbsAg(answers);
  const [chosen, setChosen] = useState<HbsAg | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const hbsag = recorded ?? chosen;
  const grams = weightGrams === null ? null : decimalGrams(weightGrams);
  const penicillin = grams === null ? null : newbornPenicillinPlan(weightKgFromGrams(grams));
  const birthDose = birthDoseForNewborn(weightGrams, pathwayId === "hbv" ? hbsag : null);
  const echo = weightGrams === null ? null : formatNewbornDoseEcho(weightGrams);
  const ready = doseReady(pathwayId, penicillin !== null, birthDose !== null, weightGrams !== null);

  function chooseHbsAg(value: HbsAg) {
    setChosen(value);
    setConfirmed(false);
  }

  return (
    <section
      aria-label="Newborn evaluation and dosing"
      className="flex flex-col gap-3"
      data-confirmed={confirmed ? "true" : "false"}
      data-subject="newborn"
    >
      <SubjectBadge subject="newborn" />
      {pathwayId === "syphilis" ? (
        <SyphilisCard
          confirmed={confirmed}
          echo={echo}
          penicillin={penicillin}
          ready={ready}
          setConfirmed={setConfirmed}
        />
      ) : null}
      {pathwayId === "hiv" ? (
        <HivCard confirmed={confirmed} echo={echo} ready={ready} setConfirmed={setConfirmed} />
      ) : null}
      {pathwayId === "hbv" ? (
        <HbvCard
          birthDose={birthDose}
          chosen={chosen}
          confirmed={confirmed}
          echo={echo}
          hbsag={hbsag}
          ready={ready}
          recorded={recorded}
          setChosen={chooseHbsAg}
          setConfirmed={setConfirmed}
        />
      ) : null}
    </section>
  );
}

function Confirmation({
  checked,
  echo,
  id,
  onChange,
  ready,
}: {
  checked: boolean;
  echo: string | null;
  id: string;
  onChange: (checked: boolean) => void;
  ready: boolean;
}) {
  return (
    <div className="flex items-start gap-2">
      <Checkbox
        aria-required
        checked={checked}
        disabled={!ready}
        id={id}
        onCheckedChange={(value) => onChange(value === true)}
      />
      <Label className="text-sm leading-snug font-normal" htmlFor={id}>
        {echo
          ? `I confirm this NEWBORN DOSE is ${echo}.`
          : "Enter the newborn birth weight before confirming a newborn dose."}
      </Label>
    </div>
  );
}

function SyphilisCard({
  confirmed,
  echo,
  penicillin,
  ready,
  setConfirmed,
}: {
  confirmed: boolean;
  echo: string | null;
  penicillin: ReturnType<typeof newbornPenicillinPlan> | null;
  ready: boolean;
  setConfirmed: (checked: boolean) => void;
}) {
  return (
    <article className="flex flex-col gap-3 rounded-xl border border-teal-700 p-3">
      <h3 className="text-sm font-semibold">NEWBORN DOSE</h3>
      <p className="text-sm">{echo ?? "Newborn birth weight is required before units/kg are calculated."}</p>
      <p className="text-sm leading-relaxed">{tenDayIndication}</p>
      <ul className="flex flex-col gap-2 text-sm leading-relaxed">
        <li>
          <span className="font-medium">Aqueous crystalline penicillin G: </span>
          {penicillin
            ? `${formatUnits(penicillin.tenDay.aqueous.unitsPerDose)} units/dose — `
            : "50,000 units/kg/dose — "}
          {penicillin?.tenDay.aqueous.routeLock ?? "IV ONLY"}. {penicillin?.tenDay.aqueous.schedule}.{" "}
          {penicillin?.tenDay.aqueous.restartAlert}
        </li>
        <li>
          <span className="font-medium">OR procaine penicillin G: </span>
          {penicillin
            ? `${formatUnits(penicillin.tenDay.procaine.unitsPerDose)} units/dose — `
            : "50,000 units/kg/dose — "}
          {penicillin?.tenDay.procaine.routeLock ?? "IM ONLY (Anterolateral Thigh) — NEVER Administer IV"}.{" "}
          {penicillin?.tenDay.procaine.schedule ?? "once daily for 10 days"}.
        </li>
      </ul>
      <p className="text-sm leading-relaxed">{singleDoseIndication}</p>
      <p className="text-sm leading-relaxed">
        <span className="font-medium">Benzathine penicillin G (Bicillin L-A): </span>
        {penicillin ? `${formatUnits(penicillin.singleDose.benzathine.unitsPerDose)} units — ` : "50,000 units/kg — "}
        {penicillin?.singleDose.benzathine.routeLock ?? "IM ONLY (Anterolateral Thigh) — NEVER Administer IV"} as a
        single dose.
        {penicillin?.cappedAtAdultMax
          ? " This per-dose amount is capped at 2,400,000 units."
          : " A single intramuscular dose does not exceed 2,400,000 units."}
      </p>
      <p className="text-sm leading-relaxed font-medium">{singleDoseBenzathineWarning}</p>
      <Confirmation
        checked={confirmed}
        echo={echo}
        id="newborn-dose-confirm-syphilis"
        onChange={setConfirmed}
        ready={ready}
      />
    </article>
  );
}

function HivCard({
  confirmed,
  echo,
  ready,
  setConfirmed,
}: {
  confirmed: boolean;
  echo: string | null;
  ready: boolean;
  setConfirmed: (checked: boolean) => void;
}) {
  return (
    <article className="flex flex-col gap-3 rounded-xl border border-teal-700 p-3">
      <h3 className="text-sm font-semibold">NEWBORN DOSE</h3>
      <p className="text-sm">{echo ?? "Newborn birth weight is required before this regimen is confirmed."}</p>
      <p className="text-sm leading-relaxed">{neonatalArvSafety.label}</p>
      <p className="text-sm leading-relaxed">
        No milligram amount is calculated on this page. Zidovudine milligrams also depend on gestational age and
        postnatal age, which are not entered here.
      </p>
      <Confirmation
        checked={confirmed}
        echo={echo}
        id="newborn-dose-confirm-hiv"
        onChange={setConfirmed}
        ready={ready}
      />
    </article>
  );
}

function HbvCard({
  birthDose,
  chosen,
  confirmed,
  echo,
  hbsag,
  ready,
  recorded,
  setChosen,
  setConfirmed,
}: {
  birthDose: ReturnType<typeof birthDoseForNewborn>;
  chosen: HbsAg | null;
  confirmed: boolean;
  echo: string | null;
  hbsag: HbsAg | null;
  ready: boolean;
  recorded: HbsAg | null;
  setChosen: (value: HbsAg) => void;
  setConfirmed: (checked: boolean) => void;
}) {
  return (
    <article className="flex flex-col gap-3 rounded-xl border border-teal-700 p-3">
      <h3 className="text-sm font-semibold">NEWBORN DOSE</h3>
      <p className="text-sm">{echo ?? "Newborn birth weight is required before a birth-dose plan is calculated."}</p>
      {recorded ? (
        <p className="text-sm">Maternal HBsAg from this pathway: {recorded}.</p>
      ) : (
        <fieldset className="flex flex-wrap gap-2 border-0 p-0">
          <legend className="mb-1 text-sm">Maternal HBsAg for this newborn plan</legend>
          {hbsAgChoices.map((choice) => (
            <button
              aria-pressed={chosen === choice.id}
              className="border-input rounded-md border px-2 py-1 text-sm"
              data-hbsag={choice.id}
              key={choice.id}
              onClick={() => setChosen(choice.id)}
              type="button"
            >
              {choice.label}
            </button>
          ))}
        </fieldset>
      )}
      {hbsag === null || birthDose === null ? (
        <p className="text-sm">
          Birth weight and maternal HBsAg are both required. Neither is guessed when it is blank.
        </p>
      ) : (
        <ul className="flex list-disc flex-col gap-1 pl-5 text-sm leading-relaxed">
          {birthDoseSafetyLines(birthDose).map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      )}
      <Confirmation
        checked={confirmed}
        echo={echo}
        id="newborn-dose-confirm-hbv"
        onChange={setConfirmed}
        ready={ready}
      />
    </article>
  );
}
