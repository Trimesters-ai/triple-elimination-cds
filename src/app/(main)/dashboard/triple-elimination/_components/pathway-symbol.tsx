import {
  Bacteria,
  BloodBag,
  Calendar,
  ChartLine,
  Dna,
  type HealthIcon,
  HivInd,
  HivPos,
  HivSelfTest,
  Liver,
  Medicines,
  Neurology,
  Outpatient,
  Pregnant,
  Pregnant3638w,
  SyphilisAlt,
  Syringe,
  TestTubes,
} from "@healthicons/react";

import type { NodeStatus, PathwayIcon } from "../_lib/types";

const symbols: Record<PathwayIcon, HealthIcon> = {
  hiv: HivInd,
  "hiv-positive": HivPos,
  "hiv-test": HivSelfTest,
  syphilis: SyphilisAlt,
  bacteria: Bacteria,
  liver: Liver,
  lab: TestTubes,
  medicine: Medicines,
  syringe: Syringe,
  calendar: Calendar,
  pregnancy: Pregnant,
  "pregnancy-late": Pregnant3638w,
  boundary: Outpatient,
  blood: BloodBag,
  neuro: Neurology,
  dna: Dna,
  chart: ChartLine,
};

export function PathwaySymbol({ icon, status }: { icon: PathwayIcon; status?: NodeStatus }) {
  const Icon = symbols[icon];
  const filled = status === "here" || status === "passed";

  return <Icon aria-hidden size={28} variant={filled ? "filled" : "outline"} />;
}
