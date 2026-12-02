import { Baby0203m, type HealthIcon, Pregnant } from "@healthicons/react";

import type { DyadSubject } from "../_lib/types";

const icons: Record<DyadSubject, HealthIcon> = {
  maternal: Pregnant,
  newborn: Baby0203m,
};

const label: Record<DyadSubject, string> = {
  maternal: "MATERNAL PERINATAL HISTORY",
  newborn: "NEWBORN EVALUATION & DOSING",
};

const tone: Record<DyadSubject, string> = {
  maternal: "border-[#3b0764] bg-[#f1f5f9] text-[#3b0764] dark:border-[#f8fafc] dark:bg-[#3b0764] dark:text-[#f8fafc]",
  newborn: "border-[#042f2e] bg-[#f0fdfa] text-[#042f2e] dark:border-[#ccfbf1] dark:bg-[#042f2e] dark:text-[#ccfbf1]",
};

export function SubjectBadge({ subject }: { subject: DyadSubject }) {
  const Icon = icons[subject];
  return (
    <p
      className={`inline-flex max-w-full items-center gap-1.5 rounded-md border px-1.5 py-1 text-[10px] leading-tight font-semibold ${tone[subject]}`}
      data-subject={subject}
    >
      <Icon aria-hidden size={18} variant="outline" />
      {label[subject]}
    </p>
  );
}
