import type { Pathway, Step } from "./types";

function maternalSteps(steps: Array<Omit<Step, "subject">>): Step[] {
  return steps.map((step) => ({ ...step, subject: "maternal" }));
}

function fetalLine(answers: Record<string, string>, early: boolean): string {
  if (answers.loss === "yes") {
    return "Pregnancy loss after 20 weeks keeps this step on the woman. The fetal-adequacy line is not used.";
  }
  if (early) {
    return "ACOG describes fetal adequacy as that dose started at least 30 days before the pregnancy ends.";
  }
  return "ACOG describes fetal adequacy as a complete course initiated at least 30 days before the pregnancy ends.";
}

function screeningSentence(answers: Record<string, string>): string {
  const exposure =
    answers.exposure === "yes"
      ? " Possible new exposure is recorded, so the published retest points stay in view."
      : "";
  return `No reactive confirmatory pair is recorded.${exposure} This page does not assign a stage.`;
}

function tenofovirTiming(answers: Record<string, string>): string {
  const neither =
    answers.hbeag === "unavailable"
      ? "WHO 2024 conditionally lists tenofovir disoproxil fumarate when neither DNA nor HBeAg is available. "
      : "";
  return `${neither}Tenofovir timing is asked only after eligibility. This page does not choose tenofovir alafenamide versus tenofovir disoproxil fumarate.`;
}

export const hivPathway: Pathway = {
  id: "hiv",
  title: "HIV",
  entry: "known",
  steps: maternalSteps([
    {
      id: "known",
      label: "Already diagnosed",
      prompt: "Is HIV already diagnosed?",
      explain:
        "WHO does not screen again when HIV is already diagnosed. Yes moves to antiretroviral therapy, and this page does not select a regimen.",
      icon: "hiv",
      choices: [
        { id: "yes", label: "Yes", next: "art-known" },
        { id: "no", label: "No", next: "documented" },
      ],
    },
    {
      id: "documented",
      label: "Result this pregnancy",
      prompt: "Is an HIV result documented for this pregnancy?",
      explain:
        "A missing result during prenatal care is catch-up at this visit, at any week. In labor, CDC 2021 lists a rapid test when status is unknown.",
      icon: "lab",
      choices: [
        { id: "prenatal-missing", label: "Not documented in prenatal care", next: "catchup" },
        { id: "labor-missing", label: "Not documented in labor", next: "rapid" },
        { id: "reactive", label: "Reactive", next: "art-reactive" },
        { id: "nonreactive", label: "Nonreactive", next: "repeat-due" },
      ],
    },
    {
      id: "catchup",
      label: "Catch-up test",
      prompt: "What is the catch-up result at this visit?",
      explain: "Catch-up is the test at this visit. It is not a 28-week branch.",
      icon: "lab",
      choices: [
        { id: "reactive", label: "Reactive", next: "art-reactive" },
        { id: "nonreactive", label: "Nonreactive", next: "repeat-due" },
      ],
    },
    {
      id: "rapid",
      label: "Rapid test in labor",
      prompt: "What is the rapid test in labor?",
      explain:
        "CDC 2021 lists a rapid test in labor when HIV status is unknown. A reactive result lists antiretroviral therapy without waiting for confirmation.",
      icon: "hiv-test",
      choices: [
        { id: "reactive", label: "Reactive", next: "art-labor" },
        { id: "nonreactive", label: "Nonreactive", next: "outside" },
      ],
    },
    {
      id: "repeat-due",
      label: "Third-trimester repeat",
      prompt: "Does a published reason for a third-trimester repeat apply?",
      explain:
        "CDC 2021 and ACOG list a third-trimester repeat, preferably before 36 weeks, only when risk or local incidence applies. WHO lists that retest in high-burden settings or when ongoing risk is known.",
      icon: "calendar",
      choices: [
        { id: "no", label: "No", next: "outside" },
        { id: "before", label: "Yes, before the third trimester", next: "repeat-ahead" },
        { id: "now", label: "Yes, due at this visit", next: "repeat-now" },
      ],
    },
    {
      id: "repeat-now",
      label: "Repeat this visit",
      prompt: "What is the third-trimester repeat at this visit?",
      explain: "The repeat is due at this visit. A reactive result moves to antiretroviral therapy.",
      icon: "lab",
      choices: [
        { id: "reactive", label: "Reactive", next: "art-reactive" },
        { id: "nonreactive", label: "Nonreactive", next: "outside" },
      ],
    },
    {
      id: "repeat-ahead",
      label: "Repeat later",
      prompt: "The third-trimester repeat stays ahead.",
      explain:
        "An indicated repeat before the third trimester is listed for later, preferably before 36 weeks. This visit does not ask for that result.",
      icon: "calendar",
      choices: [],
    },
    {
      id: "art-known",
      label: "Antiretroviral therapy",
      prompt: "Antiretroviral therapy is the open step.",
      explain:
        "Screening stops because HIV is already diagnosed. This page does not select a regimen or list an infant dose.",
      icon: "medicine",
      choices: [],
    },
    {
      id: "art-reactive",
      label: "Antiretroviral therapy",
      prompt: "Antiretroviral therapy is the open step.",
      explain:
        "For ART-naive pregnancy with no long-acting cabotegravir history, published language names dolutegravir or bictegravir plus a tenofovir-containing pair. This page does not select a regimen or list an infant dose.",
      icon: "hiv-positive",
      choices: [],
    },
    {
      id: "art-labor",
      label: "Therapy in labor",
      prompt: "Antiretroviral therapy is the open step.",
      explain:
        "CDC 2021 lists antiretroviral therapy for a reactive rapid test without waiting for confirmation. This page does not select a regimen or list an infant dose.",
      icon: "medicine",
      choices: [],
    },
    {
      id: "outside",
      label: "Outside this page",
      prompt: "This path stays with this pregnancy.",
      explain: "This page covers this pregnancy only. It does not list an infant antiretroviral dose.",
      icon: "boundary",
      choices: [],
    },
  ]),
};

export const syphilisPathway: Pathway = {
  id: "syphilis",
  title: "Syphilis",
  entry: "window",
  steps: maternalSteps([
    {
      id: "window",
      label: "This visit",
      prompt: "Which published test point is this visit?",
      explain:
        "ACOG names a syphilis test early in pregnancy, at 28 weeks, and at birth. This visit picks which of those points is open.",
      icon: "pregnancy",
      choices: [
        { id: "before-28", label: "Before 28 weeks", next: "first-test" },
        { id: "from-28", label: "From 28 weeks until birth", next: "week-28" },
        { id: "birth", label: "Birth", next: "birth-test" },
        { id: "unknown", label: "Gestational age unknown", next: "visit-test" },
      ],
    },
    {
      id: "first-test",
      label: "Early test",
      prompt: "Is the early syphilis test documented?",
      explain:
        "USPSTF and ACOG list a test as early as possible. Missing documentation keeps that test as the open step.",
      icon: "lab",
      choices: [
        { id: "documented", label: "Documented", next: "exposure" },
        { id: "missing", label: "Not documented", next: "missing-first" },
      ],
    },
    {
      id: "week-28",
      label: "28-week test",
      prompt: "Is the test at 28 weeks documented?",
      explain: "ACOG lists a test at 28 weeks. Missing documentation keeps that test as the open step.",
      icon: "calendar",
      choices: [
        { id: "documented", label: "Documented", next: "exposure" },
        { id: "missing", label: "Not documented", next: "missing-28" },
      ],
    },
    {
      id: "birth-test",
      label: "Test at birth",
      prompt: "Is the test at birth documented?",
      explain: "ACOG lists a test at birth. Missing documentation keeps that test as the open step.",
      icon: "pregnancy-late",
      choices: [
        { id: "documented", label: "Documented", next: "exposure" },
        { id: "missing", label: "Not documented", next: "missing-birth" },
      ],
    },
    {
      id: "visit-test",
      label: "Test this visit",
      prompt: "Is a syphilis test documented for this visit?",
      explain:
        "Gestational age is unknown, so this visit asks whether a test is documented. The 28-week and birth points stay in the published algorithm.",
      icon: "lab",
      choices: [
        { id: "documented", label: "Documented", next: "exposure" },
        { id: "missing", label: "Not documented", next: "missing-visit" },
      ],
    },
    {
      id: "missing-first",
      label: "Early test due",
      prompt: "The early test is the open step.",
      explain: "The early syphilis test is not documented yet. This page does not assign a stage.",
      icon: "lab",
      choices: [],
    },
    {
      id: "missing-28",
      label: "28-week test due",
      prompt: "The 28-week test is the open step.",
      explain: "The test at 28 weeks is not documented yet. This page does not assign a stage.",
      icon: "calendar",
      choices: [],
    },
    {
      id: "missing-birth",
      label: "Birth test due",
      prompt: "The test at birth is the open step.",
      explain: "The test at birth is not documented yet. This page does not assign a stage.",
      icon: "pregnancy-late",
      choices: [],
    },
    {
      id: "missing-visit",
      label: "Test due",
      prompt: "A test at this visit is the open step.",
      explain: "A syphilis test is not documented for this visit. This page does not assign a stage.",
      icon: "lab",
      choices: [],
    },
    {
      id: "exposure",
      label: "New exposure",
      prompt: "Is possible new exposure recorded since the last test?",
      explain: "Possible new exposure stays on the screening path. It does not assign a stage.",
      icon: "bacteria",
      choices: [
        { id: "yes", label: "Yes", next: "loss" },
        { id: "no", label: "No", next: "loss" },
      ],
    },
    {
      id: "loss",
      label: "Loss after 20 weeks",
      prompt: "Is there a pregnancy loss after 20 weeks?",
      explain:
        "CDC says test the woman after a pregnancy loss after 20 weeks. A loss drops the fetal-adequacy line and keeps the maternal algorithm.",
      icon: "pregnancy",
      choices: [
        { id: "yes", label: "Yes", next: "pair" },
        { id: "no", label: "No", next: "pair" },
      ],
    },
    {
      id: "pair",
      label: "Confirmatory pair",
      prompt: "Is a reactive confirmatory pair recorded?",
      explain:
        "A reactive confirmatory pair is the provider’s entry to the stage already assigned. This page does not assign the stage.",
      icon: "syphilis",
      choices: [
        { id: "yes", label: "Yes", next: "stage" },
        { id: "no", label: "No", next: "screening-complete" },
      ],
    },
    {
      id: "stage",
      label: "Stage entered",
      prompt: "Which stage is entered for this pregnancy?",
      explain:
        "The stage is entered by the provider. CDC lists different penicillin courses for early syphilis, late or unknown duration, and neurologic, eye, or ear disease.",
      icon: "syphilis",
      choices: [
        { id: "early", label: "Primary, secondary, or early latent", next: "regimen-early" },
        { id: "late", label: "Late latent or unknown duration", next: "regimen-late" },
        { id: "neuro", label: "Neurologic, eye, or ear disease", next: "regimen-neuro" },
      ],
    },
    {
      id: "screening-complete",
      label: "Screening path",
      prompt: "The screening path is the open step.",
      explain: "No reactive confirmatory pair is recorded. This page does not assign a stage.",
      icon: "boundary",
      choices: [],
      sentence: screeningSentence,
    },
    {
      id: "regimen-early",
      label: "Early syphilis",
      prompt: "CDC lists the early-syphilis course.",
      explain:
        "CDC lists benzathine penicillin G 2.4 million units intramuscularly once, with an optional second dose one week later. The named product is Bicillin L-A, not Bicillin C-R.",
      icon: "syringe",
      choices: [],
      sentence: (answers) =>
        `CDC lists benzathine penicillin G 2.4 million units intramuscularly once for primary, secondary, or early latent syphilis. A second dose one week later is CDC’s optional additional dose. The named product is long-acting benzathine penicillin G (Bicillin L-A). CDC warns that Bicillin C-R is the wrong product. ${fetalLine(answers, true)} This page does not prescribe.`,
    },
    {
      id: "regimen-late",
      label: "Late or unknown",
      prompt: "CDC lists the three-dose course.",
      explain:
        "CDC lists benzathine penicillin G 2.4 million units intramuscularly weekly for three doses. A gap longer than 9 days is the CDC restart rule, and the named product is Bicillin L-A, not Bicillin C-R.",
      icon: "syringe",
      choices: [],
      sentence: (answers) =>
        `CDC lists benzathine penicillin G 2.4 million units intramuscularly weekly for three doses for late latent syphilis or syphilis of unknown duration. A gap longer than 9 days is the CDC restart rule. The named product is Bicillin L-A, not Bicillin C-R. ${fetalLine(answers, false)} This page does not prescribe.`,
    },
    {
      id: "regimen-neuro",
      label: "Neuro, eye, or ear",
      prompt: "CDC lists the intravenous course.",
      explain:
        "CDC lists aqueous crystalline penicillin G 18–24 million units a day intravenously for 10–14 days, and lists benzathine alone as not enough for this step. Allergy during pregnancy points to desensitization, and this page does not list that schedule.",
      icon: "neuro",
      choices: [],
      sentence: (answers) =>
        `CDC lists aqueous crystalline penicillin G 18–24 million units a day intravenously for 10–14 days for neurologic, eye, or ear disease, and lists benzathine penicillin alone as not enough for this step. Allergy during pregnancy points to the CDC statement on desensitization followed by penicillin. This page does not list a desensitization schedule. ${fetalLine(answers, false)} This page does not prescribe.`,
    },
  ]),
};

export const hbvPathway: Pathway = {
  id: "hbv",
  title: "Hepatitis B",
  entry: "hbsag",
  steps: maternalSteps([
    {
      id: "hbsag",
      label: "HBsAg",
      prompt: "What is HBsAg for this pregnancy?",
      explain:
        "HBsAg is the first hepatitis B fact for this pregnancy. A missing result is catch-up at this visit, including labor.",
      icon: "blood",
      choices: [
        { id: "missing", label: "Not documented", next: "hbsag-missing" },
        { id: "negative", label: "Negative", next: "admission" },
        { id: "positive", label: "Positive", next: "dna" },
      ],
    },
    {
      id: "hbsag-missing",
      label: "HBsAg due",
      prompt: "HBsAg at this visit is the open step.",
      explain:
        "WHO and CDC list an HBsAg test at this visit. CDC lists a blood draw as soon as possible after admission, and there is no rapid-test branch.",
      icon: "lab",
      choices: [],
    },
    {
      id: "admission",
      label: "Admission repeat",
      prompt: "Does an admission repeat apply?",
      explain:
        "After a negative HBsAg, CDC lists an admission repeat for higher risk or clinical hepatitis. No means the screening path is complete.",
      icon: "calendar",
      choices: [
        { id: "no", label: "No", next: "screen-complete" },
        { id: "before", label: "Yes, before admission", next: "admit-later" },
        { id: "birth", label: "Yes, at this birth", next: "admit-result" },
      ],
    },
    {
      id: "admit-later",
      label: "Repeat at admission",
      prompt: "The admission repeat stays later.",
      explain: "The admission repeat is listed for admission. It is not drawn as today’s prenatal result.",
      icon: "calendar",
      choices: [],
    },
    {
      id: "admit-result",
      label: "Repeat result",
      prompt: "What is the admission repeat at this birth?",
      explain: "This birth asks for the admission repeat. A positive result joins the DNA path.",
      icon: "blood",
      choices: [
        { id: "positive", label: "Positive", next: "dna" },
        { id: "negative", label: "Negative", next: "screen-complete" },
      ],
    },
    {
      id: "dna",
      label: "HBV DNA",
      prompt: "Where is HBV DNA for this pregnancy?",
      explain:
        "Positive HBsAg asks for HBV DNA. Before 26 weeks, CDC lists that DNA at 26–28 weeks, so a missing result stays later. The cited line on the gauge is 200,000 IU/mL.",
      icon: "chart",
      choices: [
        { id: "later", label: "Not documented yet, before 26 weeks", next: "dna-later" },
        { id: "unavailable", label: "DNA testing unavailable", next: "hbeag" },
        { id: "below", label: "Before the cited line", next: "dna-below" },
        { id: "at-line", label: "On the cited line or past it", next: "timing" },
      ],
    },
    {
      id: "dna-later",
      label: "DNA at 26–28 weeks",
      prompt: "HBV DNA stays later.",
      explain: "Before 26 weeks, CDC lists HBV DNA at 26–28 weeks. This visit does not ask for that result.",
      icon: "dna",
      choices: [],
    },
    {
      id: "dna-below",
      label: "DNA before the line",
      prompt: "Tenofovir is not listed for this DNA result.",
      explain:
        "DNA sits before the cited 200,000 IU/mL line. Tenofovir is not listed here to prevent perinatal transmission. This page does not list an infant vaccine dose.",
      icon: "chart",
      choices: [],
    },
    {
      id: "hbeag",
      label: "HBeAg",
      prompt: "What is HBeAg while DNA testing is unavailable?",
      explain:
        "When DNA testing is unavailable, HBeAg is the next fact. A negative HBeAg does not place the DNA before the cited line.",
      icon: "lab",
      choices: [
        { id: "positive", label: "Positive", next: "timing" },
        { id: "negative", label: "Negative", next: "no-proxy" },
        { id: "unavailable", label: "HBeAg testing unavailable", next: "timing" },
      ],
    },
    {
      id: "no-proxy",
      label: "DNA was not measured",
      prompt: "A negative HBeAg does not stand in for DNA.",
      explain:
        "HBeAg is negative and DNA was not measured. That does not place the DNA before the cited line. This page does not list an infant vaccine dose.",
      icon: "lab",
      choices: [],
    },
    {
      id: "timing",
      label: "Tenofovir timing",
      prompt: "When in this pregnancy is tenofovir being considered?",
      explain:
        "Tenofovir timing is asked only after eligibility. This page does not choose tenofovir alafenamide versus tenofovir disoproxil fumarate.",
      icon: "medicine",
      choices: [
        { id: "before-second", label: "Before the second trimester", next: "later-tx" },
        { id: "second-before-28", label: "Second trimester, before 28 weeks", next: "tx-window" },
        { id: "from-28", label: "From 28 weeks until birth", next: "tx-late" },
        { id: "birth", label: "At birth", next: "tx-birth" },
      ],
      sentence: tenofovirTiming,
    },
    {
      id: "later-tx",
      label: "Start later",
      prompt: "The tenofovir start stays later.",
      explain:
        "Before the second trimester, the start stays later in this pregnancy. This page does not choose the product.",
      icon: "calendar",
      choices: [],
    },
    {
      id: "tx-window",
      label: "Two clocks",
      prompt: "Both published clocks are open.",
      explain:
        "WHO lists tenofovir disoproxil fumarate from the second trimester. CDC and the Society for Maternal-Fetal Medicine list the start at 28–32 weeks. This page does not choose the product.",
      icon: "medicine",
      choices: [],
    },
    {
      id: "tx-late",
      label: "Tenofovir record",
      prompt: "Cited tenofovir is the open record.",
      explain:
        "From 28 weeks until birth, cited tenofovir is the open record for this pregnancy. This page does not choose the product or list an infant vaccine dose.",
      icon: "medicine",
      choices: [],
    },
    {
      id: "tx-birth",
      label: "Stop at birth",
      prompt: "CDC’s algorithm stops tenofovir disoproxil fumarate at birth.",
      explain:
        "At birth, CDC’s algorithm stops tenofovir disoproxil fumarate and names a postpartum ALT watch. This page does not choose the product or list an infant vaccine dose.",
      icon: "medicine",
      choices: [],
    },
    {
      id: "screen-complete",
      label: "Screening complete",
      prompt: "Hepatitis B screening for this pregnancy is complete.",
      explain:
        "The hepatitis B screening path for this pregnancy is complete. This page does not list an infant vaccine dose.",
      icon: "boundary",
      choices: [],
    },
  ]),
};

export const pathways = [hivPathway, syphilisPathway, hbvPathway] as const;
