import { z } from "zod";

const citationSchema = z.object({
  id: z.string().min(1),
  organization: z.string().min(1),
  title: z.string().min(1),
  year: z.number().int().gte(2021).lte(2026),
  locator: z.string().min(1),
  url: z.string().url(),
  note: z.string().min(1),
});

export type Citation = z.infer<typeof citationSchema>;

const citationList = [
  {
    id: "cdc-sti-2021-syphilis-pregnancy",
    organization: "CDC",
    title: "Sexually Transmitted Infections Treatment Guidelines, 2021: Syphilis During Pregnancy",
    year: 2021,
    locator: "Treatment; missed doses; penicillin allergy; fetal death after 20 weeks",
    url: "https://www.cdc.gov/std/treatment-guidelines/syphilis-pregnancy.htm",
    note: "Benzathine penicillin G is the regimen for the stage of infection. A second 2.4 million unit dose one week later is optional for primary, secondary, or early latent syphilis. For late latent therapy, an interval over 9 days is not acceptable and the full course is repeated. Penicillin allergy in pregnancy is managed by desensitization and then penicillin. Test after a fetal death after 20 weeks.",
  },
  {
    id: "cdc-sti-2021-latent-syphilis",
    organization: "CDC",
    title: "Sexually Transmitted Infections Treatment Guidelines, 2021: Latent Syphilis",
    year: 2021,
    locator: "Late latent regimen and pregnancy dose interval",
    url: "https://www.cdc.gov/std/treatment-guidelines/latent-syphilis.htm",
    note: "Late latent syphilis or syphilis of unknown duration is benzathine penicillin G 7.2 million units total, as three doses of 2.4 million units intramuscularly at 1-week intervals. Pregnant patients with any dose delayed more than 9 days repeat the full course.",
  },
  {
    id: "cdc-sti-2021-neurosyphilis",
    organization: "CDC",
    title:
      "Sexually Transmitted Infections Treatment Guidelines, 2021: Neurosyphilis, Ocular Syphilis, and Otosyphilis",
    year: 2021,
    locator: "Recommended regimen",
    url: "https://www.cdc.gov/std/treatment-guidelines/neurosyphilis.htm",
    note: "Aqueous crystalline penicillin G 18–24 million units per day intravenously for 10–14 days. Benzathine penicillin alone does not complete this step.",
  },
  {
    id: "cdc-sti-2021-congenital-syphilis",
    organization: "CDC",
    title: "Sexually Transmitted Infections Treatment Guidelines, 2021: Congenital Syphilis",
    year: 2021,
    locator: "Evaluation and treatment of infants",
    url: "https://www.cdc.gov/std/treatment-guidelines/congenital-syphilis.htm",
    note: "Aqueous crystalline penicillin G and procaine penicillin G are 10-day neonatal regimens at 50,000 units/kg/dose. Aqueous penicillin G is intravenous only. Procaine penicillin G and benzathine penicillin G are intramuscular only and are not given intravenously. Benzathine penicillin G is a single dose and is not adequate when maternal treatment was missing or inadequate, including Bicillin C-R, unless the full evaluation is normal and follow-up is certain. A single intramuscular or daily intramuscular dose does not exceed 2.4 million units.",
  },
  {
    id: "acog-syphilis-pregnancy-faq",
    organization: "ACOG",
    title: "Syphilis Screening in Pregnancy: Physician FAQs",
    year: 2025,
    locator: "Adequate treatment",
    url: "https://www.acog.org/clinical/resources/physician-faqs/syphilis-screening-in-pregnancy/",
    note: "Early syphilis is adequate for the pregnancy when at least one 2.4 million unit benzathine dose is given at least 30 days before the pregnancy ends. Late latent or unknown duration is three weekly 2.4 million unit doses, and that course is initiated at least 30 days before the pregnancy ends. An interval over 9 days restarts the late-latent course. The named product is long-acting benzathine penicillin G, not Bicillin C-R.",
  },
  {
    id: "cdc-acip-hepb-infant-schedule",
    organization: "CDC",
    title: "Hepatitis B Perinatal Vaccine Information",
    year: 2025,
    locator: "Table. Hepatitis B vaccine schedules by infant birth weight and maternal HBsAg status",
    url: "https://www.cdc.gov/hepatitis-b/hcp/perinatal-provider-overview/vaccine-administration.html",
    note: "Infants under 2,000 g born to an HBsAg-positive or HBsAg-unknown mother receive vaccine and HBIG within 12 hours, then three more doses. Infants under 2,000 g born to an HBsAg-negative mother defer the first dose until hospital discharge or age 1 month, whichever is earlier. Infants at or above 2,000 g follow the standard birth-dose clocks.",
  },
  {
    id: "cdc-child-schedule-hepb-notes",
    organization: "CDC",
    title: "Child and Adolescent Immunization Schedule Notes: Hepatitis B",
    year: 2025,
    locator: "Hepatitis B vaccination by maternal HBsAg status and birth weight",
    url: "https://www.cdc.gov/vaccines/hcp/imz-schedules/child-adolescent-notes.html",
    note: "The under-2,000 g birth dose for an HBsAg-positive mother does not count toward the series. HBsAg-unknown infants at or above 2,000 g get vaccine within 12 hours and HBIG by day 7 only if the mother is HBsAg-positive. Only single-antigen vaccine is used at birth. The final dose is not given before 24 weeks.",
  },
  {
    id: "who-2024-chronic-hepatitis-b",
    organization: "WHO",
    title: "Guidelines for the prevention, diagnosis, care and treatment for people with chronic hepatitis B infection",
    year: 2024,
    locator: "Antiviral prophylaxis to prevent mother-to-child transmission",
    url: "https://www.who.int/publications/i/item/9789240090903",
    note: "Tenofovir disoproxil fumarate is listed from the second trimester when HBV DNA is at or above 200,000 IU/mL, when HBeAg is positive and DNA is unavailable, and conditionally when neither DNA nor HBeAg is available. A negative HBeAg does not show that DNA is below that line.",
  },
  {
    id: "cdc-hbv-perinatal-algorithm",
    organization: "CDC",
    title: "Perinatal hepatitis B prevention: clinical overview",
    year: 2025,
    locator: "Maternal antiviral timing and stop at birth",
    url: "https://www.cdc.gov/hepatitis-b/hcp/perinatal-provider-overview/clinical-overview.html",
    note: "CDC and the Society for Maternal-Fetal Medicine list tenofovir when DNA is on or past 200,000 IU/mL, with the start at 28–32 weeks. This project's algorithm stops tenofovir disoproxil fumarate at birth and names a postpartum ALT watch. It does not choose tenofovir alafenamide versus tenofovir disoproxil fumarate before that stop.",
  },
  {
    id: "nih-perinatal-infant-arv",
    organization: "NIH ClinicalInfo",
    title: "Antiretroviral Management of Infants With In Utero, Intrapartum, or Breastfeeding Exposure to HIV",
    year: 2026,
    locator: "Table 11 and Table 11.1",
    url: "https://clinicalinfo.hiv.gov/en/guidelines/perinatal/management-infants-utero-intrapartum-breastfeeding-hiv-exposure",
    note: "Scenario selection uses maternal HIV RNA of 50 copies/mL and the 20-week and last-4-week clocks. Zidovudine, lamivudine, dolutegravir, and nevirapine doses are banded by gestational age at birth and postnatal age. Intravenous zidovudine is 75% of the oral dose at the same interval. Nevirapine is not active against HIV-2.",
  },
  {
    id: "nih-perinatal-initial-art",
    organization: "NIH ClinicalInfo",
    title: "Initial Use of Antiretroviral Therapy During Pregnancy",
    year: 2026,
    locator: "Preferred regimens for ART-naive pregnancy",
    url: "https://clinicalinfo.hiv.gov/en/guidelines/perinatal/recommendations-arv-drugs-pregnancy-initial-use-antiretroviral-therapy",
    note: "For ART-naive pregnancy without prior long-acting cabotegravir PrEP, preferred regimens are dolutegravir or bictegravir plus a tenofovir-containing pair. After cabotegravir PrEP, the preferred regimen is darunavir/ritonavir plus a tenofovir-containing pair, and ART starts before genotype returns. Gestational age does not band that maternal list.",
  },
] as const satisfies ReadonlyArray<z.input<typeof citationSchema>>;

const parsedCitations = z.array(citationSchema).parse(citationList);

export const citationIds: CitationId[] = parsedCitations.map((citation) => citation.id as CitationId);

export type CitationId = (typeof citationList)[number]["id"];

const citationMap = new Map<CitationId, Citation>(
  parsedCitations.map((citation) => [citation.id as CitationId, citation]),
);

export function getCitation(id: CitationId): Citation {
  const citation = citationMap.get(id);
  if (!citation) {
    throw new Error(`Missing citation ${id}.`);
  }
  return citation;
}

export function listCitations(): Citation[] {
  return parsedCitations;
}
