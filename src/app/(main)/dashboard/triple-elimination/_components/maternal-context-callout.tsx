import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

import type { PathwayId } from "../_lib/types";
import { SubjectBadge } from "./subject-badge";

const copy: Record<PathwayId, string> = {
  hiv: "Intrapartum continuous intravenous zidovudine is maternal history. It is not a newborn dose. This page has no maternal weight field.",
  hbv: "Third-trimester tenofovir disoproxil fumarate 300 mg is a maternal reference. It does not replace newborn hepatitis B immune globulin and hepatitis B vaccine. This page has no maternal weight field.",
  syphilis:
    "Maternal benzathine penicillin G (Bicillin L-A) history stays on the maternal record. Inadvertent Bicillin C-R is inadequate maternal treatment. Maternal aqueous crystalline penicillin G is not a newborn order. This page has no maternal weight field.",
};

export function MaternalContextCallout({ pathwayId }: { pathwayId: PathwayId }) {
  return (
    <Alert data-maternal-context="true">
      <div className="flex flex-col gap-2">
        <SubjectBadge subject="maternal" />
        <AlertTitle>Maternal OB Context (Do Not Order on Newborn Chart)</AlertTitle>
        <AlertDescription className="text-foreground">{copy[pathwayId]}</AlertDescription>
      </div>
    </Alert>
  );
}
