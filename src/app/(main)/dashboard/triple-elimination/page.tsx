import type { Metadata } from "next";

import { CdsShell } from "./_components/cds-shell";

export const metadata: Metadata = {
  title: "Triple Elimination",
  description:
    "HIV, syphilis, and hepatitis B pathway trees for this pregnancy, with the open step docked beside the tree.",
  alternates: {
    canonical: "/dashboard/triple-elimination",
  },
};

export default function Page() {
  return <CdsShell />;
}
