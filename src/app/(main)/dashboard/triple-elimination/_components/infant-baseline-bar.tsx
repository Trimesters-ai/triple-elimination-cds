"use client";

import { useEffect, useRef, useState } from "react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { useCdsVault } from "./cds-vault-store";
import { SubjectBadge } from "./subject-badge";
import { formatGramInput, formatKgInput, formatNewbornDoseEcho, interpretWeight, kgToGrams } from "./weight-units";

export function InfantBaselineBar() {
  const hydrated = useCdsVault((state) => state.hydrated);
  const weightGrams = useCdsVault((state) => state.weightGrams);
  const setWeightGrams = useCdsVault((state) => state.setWeightGrams);
  const [kgDraft, setKgDraft] = useState("");
  const [gramDraft, setGramDraft] = useState("");
  const [kgInvalid, setKgInvalid] = useState(false);
  const [gramInvalid, setGramInvalid] = useState(false);
  const editingRef = useRef<"kg" | "g" | null>(null);

  useEffect(() => {
    if (weightGrams === null) {
      editingRef.current = null;
      setKgDraft("");
      setGramDraft("");
      setKgInvalid(false);
      setGramInvalid(false);
      return;
    }

    if (editingRef.current !== "kg") {
      setKgDraft(formatKgInput(weightGrams));
      setKgInvalid(false);
    }
    if (editingRef.current !== "g") {
      setGramDraft(formatGramInput(weightGrams));
      setGramInvalid(false);
    }
  }, [weightGrams]);

  let echo = "Enter the newborn birth weight in kilograms or grams.";
  if (kgInvalid) echo = "Enter a newborn birth weight in kilograms, or clear the field.";
  else if (gramInvalid) echo = "Enter a newborn birth weight in grams, or clear the field.";
  else if (weightGrams !== null) echo = formatNewbornDoseEcho(weightGrams);

  return (
    <section
      aria-labelledby="infant-baseline-heading"
      className="flex flex-col gap-3 border-b px-4 py-3 md:px-6"
      data-weight-subject="newborn"
    >
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div className="flex flex-col gap-2">
          <SubjectBadge subject="newborn" />
          <h2 className="text-sm font-medium" id="infant-baseline-heading">
            Newborn birth weight
          </h2>
        </div>
        <p aria-live="polite" className="text-muted-foreground text-sm" id="infant-weight-echo">
          {echo}
        </p>
      </div>
      <div className="flex flex-wrap gap-3">
        <div className="grid w-full max-w-44 gap-1.5">
          <Label htmlFor="infant-weight-kg">Newborn birth weight (kg)</Label>
          <Input
            aria-describedby="infant-weight-echo"
            aria-invalid={kgInvalid || undefined}
            autoComplete="off"
            disabled={!hydrated}
            id="infant-weight-kg"
            inputMode="decimal"
            onBlur={() => {
              editingRef.current = null;
              if (!kgInvalid && weightGrams !== null) setKgDraft(formatKgInput(weightGrams));
            }}
            onChange={(event) => {
              const raw = event.target.value;
              editingRef.current = "kg";
              setKgDraft(raw);
              const parsed = interpretWeight(raw);
              if (parsed.kind === "empty") {
                setKgInvalid(false);
                setGramInvalid(false);
                setGramDraft("");
                setWeightGrams(null);
                return;
              }
              if (parsed.kind === "invalid") {
                setKgInvalid(true);
                return;
              }
              const grams = kgToGrams(parsed.value);
              setKgInvalid(false);
              setGramInvalid(false);
              setGramDraft(formatGramInput(grams));
              setWeightGrams(grams);
            }}
            value={kgDraft}
          />
        </div>
        <div className="grid w-full max-w-44 gap-1.5">
          <Label htmlFor="infant-weight-g">Newborn birth weight (g)</Label>
          <Input
            aria-describedby="infant-weight-echo"
            aria-invalid={gramInvalid || undefined}
            autoComplete="off"
            disabled={!hydrated}
            id="infant-weight-g"
            inputMode="decimal"
            onBlur={() => {
              editingRef.current = null;
              if (!gramInvalid && weightGrams !== null) setGramDraft(formatGramInput(weightGrams));
            }}
            onChange={(event) => {
              const raw = event.target.value;
              editingRef.current = "g";
              setGramDraft(raw);
              const parsed = interpretWeight(raw);
              if (parsed.kind === "empty") {
                setGramInvalid(false);
                setKgInvalid(false);
                setKgDraft("");
                setWeightGrams(null);
                return;
              }
              if (parsed.kind === "invalid") {
                setGramInvalid(true);
                return;
              }
              setGramInvalid(false);
              setKgInvalid(false);
              setKgDraft(formatKgInput(parsed.value));
              setWeightGrams(parsed.value);
            }}
            value={gramDraft}
          />
        </div>
      </div>
    </section>
  );
}
