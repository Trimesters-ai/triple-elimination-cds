import type {
  Annotation,
  Bundle,
  BundleEntry,
  CarePlan,
  CodeableConcept,
  Dosage,
  Extension,
  GuidanceResponse,
  ImmunizationRecommendation,
  MedicationRequest,
  Observation,
  Patient,
  Quantity,
  Reference,
  RelatedPerson,
  Resource,
} from "@medplum/fhirtypes";

import { type CitationId, getCitation } from "@/lib/citations/registry";
import type { BirthDosePlan } from "@/lib/engines/hbv/birth-dose";
import type { MaternalHbvPlan } from "@/lib/engines/hbv/maternal";
import { type DolutegravirDose, type MgKgDose, neonatalArvSafety } from "@/lib/engines/hiv/dosing";
import type { MaternalArtPlan } from "@/lib/engines/hiv/maternal";
import type { HivPlan, PanelOption } from "@/lib/engines/hiv/plan";
import { notAPrescription } from "@/lib/engines/result";
import { bicillinCrInadequateStatement } from "@/lib/engines/syphilis/course";
import type { SyphilisSuccess } from "@/lib/engines/syphilis/machine";
import { isSessionUuid, type SessionPathwayId } from "@/lib/session/record";

const RXNORM = "http://www.nlm.nih.gov/research/umls/rxnorm";
const LOINC = "http://loinc.org";
const UCUM = "http://unitsofmeasure.org";
const CVX = "http://hl7.org/fhir/sid/cvx";
const SNOMED = "http://snomed.info/sct";
const FORECAST = "http://terminology.hl7.org/CodeSystem/immunization-recommendation-status";
const LOCAL_FORECAST = "urn:triple-elimination:forecast";
const PRESCRIBES = "urn:triple-elimination:prescribes";
const ROLE = "http://terminology.hl7.org/CodeSystem/v3-RoleCode";
const NEWBORN = "Patient/newborn";
const MOTHER = "RelatedPerson/mother";

const pathwayTitle: Record<SessionPathwayId, string> = {
  hiv: "HIV",
  syphilis: "Syphilis",
  hbv: "Hepatitis B",
};

export type FhirSession = {
  sessionId: string;
  updatedAt: string;
  weightGrams: number | null;
  pathwayId: SessionPathwayId;
  selection: Record<SessionPathwayId, string>;
  stepTitles?: Partial<Record<SessionPathwayId, string>>;
};

export type MaternalLabs = {
  rprTiter?: string;
  vdrlTiter?: string;
  hivRnaCopiesPerMl?: string;
  hbsag?: "positive" | "negative" | "unknown";
  hbvDnaIuPerMl?: string;
};

export type FhirExportInput = {
  session: FhirSession;
  hiv?: HivPlan;
  syphilis?: SyphilisSuccess;
  birthDose?: BirthDosePlan;
  maternalHbv?: MaternalHbvPlan;
  maternalArt?: MaternalArtPlan;
  maternalLabs?: MaternalLabs;
};

type DraftIntent = "proposal" | "option";

const doesNotPrescribe: Extension[] = [{ url: PRESCRIBES, valueBoolean: false }];

export function exportFhirBundle(input: FhirExportInput): Bundle {
  if (!isSessionUuid(input.session.sessionId)) {
    throw new Error("FHIR export needs a session UUID.");
  }

  const when = fhirDateTime(input.session.updatedAt);
  const builder = new BundleBuilder(input.session, when);
  builder.addPatient();
  builder.addMother();
  builder.addWeight();
  if (input.maternalLabs) builder.addMaternalLabs(input.maternalLabs);
  builder.addPathwayActivities();

  if (input.hiv) builder.addHiv(input.hiv);
  if (input.syphilis) builder.addSyphilis(input.syphilis);
  if (input.birthDose) builder.addBirthDose(input.birthDose);
  if (input.maternalHbv) builder.addMaternalHbv(input.maternalHbv);
  if (input.maternalArt) builder.addMaternalArt(input.maternalArt);

  return builder.toBundle();
}

class BundleBuilder {
  private readonly entries: BundleEntry[] = [];
  private readonly notes: string[] = [];
  private readonly citationIds: CitationId[] = [];
  private readonly activities: NonNullable<CarePlan["activity"]> = [];
  private readonly maternalObservationIds = new Set<string>();
  private medCount = 0;
  private citationCount = 0;

  constructor(
    private readonly session: FhirSession,
    private readonly when: string,
  ) {}

  addPatient() {
    const patient: Patient = {
      resourceType: "Patient",
      id: "newborn",
      identifier: [{ system: "urn:triple-elimination:session", value: this.session.sessionId }],
      extension: doesNotPrescribe,
      text: {
        status: "generated",
        div: '<div xmlns="http://www.w3.org/1999/xhtml">Anonymous newborn session. No name is stored.</div>',
      },
    };
    this.push(patient);
  }

  addMother() {
    const mother: RelatedPerson = {
      resourceType: "RelatedPerson",
      id: "mother",
      patient: this.patientRef(),
      relationship: [
        {
          coding: [{ system: ROLE, code: "NMTH", display: "natural mother" }],
          text: "natural mother",
        },
      ],
    };
    this.push(mother);
  }

  addWeight() {
    if (this.session.weightGrams === null) return;
    const observation: Observation = {
      resourceType: "Observation",
      id: "weight",
      status: "final",
      category: [
        {
          coding: [
            {
              system: "http://terminology.hl7.org/CodeSystem/observation-category",
              code: "vital-signs",
              display: "Vital Signs",
            },
          ],
        },
      ],
      code: {
        coding: [{ system: LOINC, code: "29463-7", display: "Body weight" }],
        text: "Infant baseline weight",
      },
      subject: this.patientRef(),
      effectiveDateTime: this.when,
      valueQuantity: {
        value: this.session.weightGrams,
        unit: "g",
        system: UCUM,
        code: "g",
      },
    };
    this.push(observation);
  }

  addPathwayActivities() {
    for (const pathwayId of ["hiv", "syphilis", "hbv"] as const) {
      const stepId = this.session.selection[pathwayId];
      const title = this.session.stepTitles?.[pathwayId] || stepId || "not selected";
      this.activities.push({
        detail: {
          kind: "Task",
          status: "not-started",
          description: `${pathwayTitle[pathwayId]} pathway. Selected step: ${title}. This records the open step. It is not an order.`,
        },
      });
    }
  }

  addHiv(plan: HivPlan) {
    this.addCitations(plan.citations);
    if (plan.action === "discontinue") {
      this.notes.push("The cited action is to discontinue. No regimen is exported.");
      return;
    }
    if (plan.action === "conflict") {
      this.notes.push("The entered clocks conflict, so no regimen is exported.");
      return;
    }
    if (plan.action === "not-selected") {
      this.notes.push("No infant antiretroviral regimen is selected.");
      return;
    }
    if (plan.action === "birth-nat-positive-treat") {
      this.notes.push(
        "A positive birth nucleic acid test is cited for treatment, and this export does not select a regimen.",
      );
      return;
    }
    if (plan.ftcAlternative === "named-not-dosed") {
      this.notes.push(
        "Emtricitabine is named as an alternative and is not dosed, so no emtricitabine request is exported.",
      );
    }
    if (plan.ifCompanionShorterThan6WeeksAndBirthNatNegative) {
      this.notes.push(
        "If the companion drugs stop before 6 weeks and the birth nucleic acid test is negative, zidovudine continues to 6 weeks.",
      );
    }

    if (plan.action === "panel-options") {
      for (const option of plan.options ?? []) this.addHivOption(plan, option);
      return;
    }

    if (plan.selected === "zidovudine-2-weeks") {
      this.addZidovudine(plan, "proposal", plan.zdvWeeks, undefined);
      return;
    }

    if (plan.selected === "presumptive-therapy") {
      this.addZidovudine(plan, "proposal", plan.zdvWeeks, undefined);
      this.addLamivudine(plan, "proposal", undefined);
      this.addAnchor(plan, "proposal", undefined);
    }
  }

  addSyphilis(plan: SyphilisSuccess) {
    this.addCitations(plan.citations);
    this.addFocusedObservation({
      id: "maternal-syphilis-treatment",
      display: "Maternal syphilis treatment adequacy",
      valueString: maternalSyphilisText(plan),
    });
    if (plan.allergy === "desensitization-required") {
      this.notes.push(
        "Penicillin allergy is recorded and desensitization has not been recorded. No alternative drug is listed, and no penicillin request is exported.",
      );
      return;
    }

    if (plan.stage === "early") {
      if (plan.optionalSecond === "cited-7-day") {
        this.notes.push("An optional second early maternal dose at the cited 7-day interval is recorded.");
      }
      if (plan.optionalSecond === "off-interval") {
        this.notes.push("An optional second early maternal dose is recorded off the cited 7-day interval.");
      }
      return;
    }

    if (plan.stage === "late") {
      if (!plan.complete) {
        this.notes.push(
          plan.seriesDays.length === 0
            ? "The cited late maternal course is three doses. This export does not schedule dates and does not order penicillin for the newborn."
            : `${plan.seriesDays.length} of 3 cited late maternal doses are recorded. This export does not schedule the remaining doses.`,
        );
      }
      return;
    }

    if (!plan.matchesCitedCourse) this.notes.push(neuroGap(plan));
  }

  addMaternalLabs(labs: MaternalLabs) {
    if (labs.rprTiter) {
      this.addFocusedObservation({
        id: "maternal-rpr",
        loinc: "20507-0",
        display: "Reagin Ab [Titer] in Serum by RPR",
        valueString: labs.rprTiter,
      });
    }
    if (labs.vdrlTiter) {
      this.addFocusedObservation({
        id: "maternal-vdrl",
        loinc: "31147-2",
        display: "Reagin Ab [Titer] in Serum by VDRL",
        valueString: labs.vdrlTiter,
      });
    }
    if (labs.hivRnaCopiesPerMl) {
      this.addFocusedObservation({
        id: "maternal-hiv-rna",
        loinc: "20447-9",
        display: "HIV 1 RNA [Units/volume] (viral load) in Serum or Plasma by NAA with probe detection",
        valueQuantity: quantity(labs.hivRnaCopiesPerMl, "copies/mL", "{copies}/mL"),
      });
    }
    if (labs.hbsag) this.addHbsAgObservation(labs.hbsag);
    if (labs.hbvDnaIuPerMl) {
      this.addFocusedObservation({
        id: "maternal-hbv-dna",
        loinc: "42595-9",
        display: "Hepatitis B virus DNA [Units/volume] in Serum or Plasma by NAA with probe detection",
        valueQuantity: quantity(labs.hbvDnaIuPerMl, "IU/mL", "[iU]/mL"),
      });
    }
  }

  addBirthDose(plan: BirthDosePlan) {
    this.addCitations(plan.citations);
    const recommendation: ImmunizationRecommendation = {
      resourceType: "ImmunizationRecommendation",
      id: "hepb-birth",
      patient: this.patientRef(),
      date: this.when,
      recommendation: [vaccineRecommendation(plan), ...hbigRecommendation(plan)],
    };
    this.push(recommendation);
    this.addHbsAgObservation(plan.maternalHbsAg);
    this.notes.push("Hepatitis B birth immunizations are recommendations. No administered Immunization is exported.");
    this.notes.push("Maternal tenofovir does not replace newborn hepatitis B immune globulin and hepatitis B vaccine.");
  }

  addMaternalHbv(plan: MaternalHbvPlan) {
    this.addCitations(plan.citations);
    if (
      plan.step === "tx-from-28" ||
      plan.step === "tx-birth" ||
      plan.step === "two-clocks" ||
      plan.step === "later-tx"
    ) {
      this.notes.push(
        "Maternal hepatitis B antiviral timing is cited. This export does not choose tenofovir alafenamide versus tenofovir disoproxil fumarate and does not include a dose.",
      );
    }
    if (plan.stopProduct === "tenofovir-disoproxil-fumarate") {
      this.notes.push("When maternal antiviral treatment stops, the cited product is tenofovir disoproxil fumarate.");
    }
  }

  addMaternalArt(plan: MaternalArtPlan) {
    this.addCitations(plan.citations);
    if (plan.selection === "preferred-class" && plan.options.length > 0) {
      this.notes.push(`Cited maternal regimen class, not a selected product: ${plan.options.join("; ")}.`);
      return;
    }
    this.notes.push(`No maternal antiretroviral product is selected (${plan.reason}).`);
  }

  toBundle(): Bundle {
    const carePlanId = "careplan";
    const carePlan: CarePlan = {
      resourceType: "CarePlan",
      id: carePlanId,
      status: "draft",
      intent: "proposal",
      title: "Triple elimination decision support",
      description: `${notAPrescription.statement} Open pathway: ${pathwayTitle[this.session.pathwayId]}.`,
      subject: this.patientRef(),
      created: this.when.slice(0, 10),
      extension: doesNotPrescribe,
      note: annotations(...this.notes),
      supportingInfo: this.citationReferences(),
      activity: this.activities,
    };
    this.push(carePlan);

    const guidance: GuidanceResponse = {
      resourceType: "GuidanceResponse",
      id: "guidance",
      status: "success",
      moduleUri: "urn:triple-elimination:cds",
      subject: this.patientRef(),
      occurrenceDateTime: this.when,
      result: { reference: `CarePlan/${carePlanId}` },
      extension: doesNotPrescribe,
      note: annotations(notAPrescription.statement),
    };
    this.push(guidance);

    return {
      resourceType: "Bundle",
      type: "collection",
      timestamp: this.when,
      identifier: { system: "urn:triple-elimination:bundle", value: this.session.sessionId },
      meta: {
        tag: [
          {
            system: "urn:triple-elimination:export",
            code: "decision-support",
            display: "Decision support export. Not a prescription.",
          },
        ],
      },
      entry: this.entries,
    };
  }

  private addHivOption(plan: HivPlan, option: PanelOption) {
    this.addZidovudine(plan, "option", option.zdvWeeks, option.id);
    if (option.anchor) {
      this.addLamivudine(plan, "option", option.id);
      this.addAnchor(plan, "option", option.id, option.anchor);
    }
  }

  private addZidovudine(plan: HivPlan, intent: DraftIntent, weeks: HivPlan["zdvWeeks"], optionId: string | undefined) {
    if (!plan.zdv || plan.zdv.listed === false) {
      this.notes.push("Zidovudine is outside the published table, so no zidovudine quantity is exported.");
      return;
    }
    const hours = plan.startWithinHoursOfBirth === 6 ? " Start within 6 hours of birth." : "";
    this.addRequest({
      intent,
      medication: rx("11413", "zidovudine"),
      dosage: mgDosage(plan.zdv, weeks, `${weekLength(weeks)}${hours}`),
      note: hivNote(optionId),
    });
  }

  private addLamivudine(plan: HivPlan, intent: DraftIntent, optionId: string | undefined) {
    if (!plan.lamivudine || plan.lamivudine.listed === false) {
      this.notes.push("Lamivudine is outside the published table, so no lamivudine quantity is exported.");
      return;
    }
    const range = plan.companionWeeks
      ? `${plan.companionWeeks.min} to ${plan.companionWeeks.max} weeks, without a single consensus length.`
      : "Duration is not selected.";
    this.addRequest({
      intent,
      medication: rx("68244", "lamivudine"),
      dosage: mgDosage(plan.lamivudine, null, range),
      note: hivNote(optionId),
    });
  }

  private addAnchor(
    plan: HivPlan,
    intent: DraftIntent,
    optionId: string | undefined,
    anchor: HivPlan["anchor"] = plan.anchor,
  ) {
    if (!anchor || anchor.drug === "not-listed") {
      const reason = anchor?.drug === "not-listed" ? anchor.reason : unlistedAnchorReason(plan.anchor);
      this.notes.push(
        reason === "hiv-2-outside-dtg-band"
          ? "HIV-2 outside the dolutegravir band has no listed anchor, so no anchor request is exported."
          : "No presumptive anchor is listed for this band, so no anchor request is exported.",
      );
      return;
    }
    if (anchor.drug === "dtg") {
      this.addDolutegravir(anchor.dose, intent, optionId);
      return;
    }
    if (anchor.dose.listed === false) {
      this.notes.push("Nevirapine is outside the published table, so no nevirapine quantity is exported.");
      return;
    }
    this.addRequest({
      intent,
      medication: rx("53654", "nevirapine"),
      dosage: mgDosage(anchor.dose, null, "Nevirapine anchor dose."),
      note: hivNote(optionId),
    });
  }

  private addDolutegravir(dose: DolutegravirDose, intent: DraftIntent, optionId: string | undefined) {
    if (dose.listed === false) {
      this.notes.push("Dolutegravir is outside the published table, so no dolutegravir quantity is exported.");
      return;
    }
    this.addRequest({
      intent,
      medication: rx("1433868", "dolutegravir"),
      dosage: [
        {
          text: `${dose.milligrams} mg dispersible tablet every ${dose.intervalHours} hours.`,
          route: routeConcept("oral"),
          timing: { repeat: { frequency: 1, period: dose.intervalHours, periodUnit: "h" } },
          doseAndRate: doseAndRate(dose.milligrams, "mg", "mg"),
        },
      ],
      note: hivNote(optionId),
    });
  }

  private addRequest(input: { intent: DraftIntent; medication: CodeableConcept; dosage: Dosage[]; note?: string }) {
    this.medCount += 1;
    const request: MedicationRequest = {
      resourceType: "MedicationRequest",
      id: `med-${this.medCount}`,
      status: "draft",
      intent: input.intent,
      doNotPerform: false,
      medicationCodeableConcept: input.medication,
      subject: this.patientRef(),
      authoredOn: this.when,
      extension: doesNotPrescribe,
      dosageInstruction: input.dosage,
      note: annotations(input.note),
    };
    this.remember(request);
  }

  private remember(resource: MedicationRequest) {
    this.push(resource);
    this.activities.push({
      reference: { reference: `${resource.resourceType}/${resource.id}` },
    });
  }

  private addCitations(ids: readonly CitationId[]) {
    for (const id of ids) {
      if (!this.citationIds.includes(id)) this.citationIds.push(id);
    }
  }

  private citationReferences(): CarePlan["supportingInfo"] {
    return this.citationIds.map((id) => {
      this.citationCount += 1;
      const citation = getCitation(id);
      const resourceId = `cite-${this.citationCount}`;
      this.push({
        resourceType: "DocumentReference",
        id: resourceId,
        status: "current",
        description: `${citation.organization} ${citation.year}. ${citation.locator}`,
        date: this.when,
        content: [
          {
            attachment: {
              contentType: "text/html",
              url: citation.url,
              title: citation.title,
            },
          },
        ],
      });
      return { reference: `DocumentReference/${resourceId}` };
    });
  }

  private addHbsAgObservation(value: MaternalLabs["hbsag"]) {
    if (!value || this.maternalObservationIds.has("maternal-hbsag")) return;
    this.addFocusedObservation({
      id: "maternal-hbsag",
      loinc: "5196-1",
      display: "Hepatitis B virus surface Ag [Presence] in Serum",
      valueString: value,
    });
  }

  private addFocusedObservation(input: {
    id: string;
    loinc?: string;
    display: string;
    valueString?: string;
    valueQuantity?: Quantity;
  }) {
    this.maternalObservationIds.add(input.id);
    const observation: Observation = {
      resourceType: "Observation",
      id: input.id,
      status: "final",
      code: {
        ...(input.loinc ? { coding: [{ system: LOINC, code: input.loinc, display: input.display }] } : {}),
        text: input.display,
      },
      subject: this.patientRef(),
      focus: [this.motherRef()],
      effectiveDateTime: this.when,
      ...(input.valueString ? { valueString: input.valueString } : {}),
      ...(input.valueQuantity ? { valueQuantity: input.valueQuantity } : {}),
    };
    this.push(observation);
  }

  private patientRef(): Reference<Patient> {
    return { reference: NEWBORN };
  }

  private motherRef(): Reference<RelatedPerson> {
    return { reference: MOTHER };
  }

  private push(resource: Resource) {
    if (!resource.id) throw new Error("FHIR resource is missing an id.");
    this.entries.push({
      fullUrl: `${resource.resourceType}/${resource.id}`,
      resource,
    });
  }
}

function rx(code: string, display: string): CodeableConcept {
  return { coding: [{ system: RXNORM, code, display }], text: display };
}

function annotations(...lines: Array<string | undefined>): Annotation[] | undefined {
  const text = [notAPrescription.statement, ...lines].filter((line): line is string => Boolean(line));
  if (text.length === 0) return undefined;
  return text.map((line) => ({ text: line }));
}

function optionNote(optionId: string | undefined): string | undefined {
  if (!optionId) return undefined;
  return `Option ${optionId}. Not a selected regimen.`;
}

function hivNote(optionId: string | undefined): string {
  return [optionNote(optionId), neonatalArvSafety.label].filter((line): line is string => Boolean(line)).join(" ");
}

function maternalSyphilisText(plan: SyphilisSuccess): string {
  let history = "Maternal syphilis treatment on this export is history for the mother. It is not a newborn order.";
  if (plan.stage === "early" && plan.requiredDoseMet && plan.requiredDoseDay) {
    history = `Recorded maternal benzathine penicillin G on pregnancy day ${plan.requiredDoseDay}. This is maternal history, not a newborn order.`;
  } else if (plan.stage === "early") {
    history =
      "The entered maternal course does not meet the cited early syphilis dose. This is maternal history, not a newborn order.";
  } else if (plan.stage === "late" && plan.seriesDays.length > 0) {
    history = `Recorded maternal benzathine penicillin G on pregnancy days ${plan.seriesDays.join(", ")}. This is maternal history, not a newborn order.`;
  } else if (plan.stage === "neuro" && plan.matchesCitedCourse) {
    history = "Recorded maternal aqueous crystalline penicillin G. This is maternal history, not a newborn order.";
  }
  if (!plan.bicillinCrInadequate) return history;
  return `${bicillinCrInadequateStatement} ${history}`;
}

function weekLength(weeks: HivPlan["zdvWeeks"]): string {
  if (weeks === null) return "Duration is not selected.";
  if (weeks === 2 || weeks === 6) return `${weeks} weeks.`;
  return `${weeks.min} to ${weeks.max} weeks, without a single selected length.`;
}

function mgDosage(dose: Extract<MgKgDose, { listed: true }>, weeks: HivPlan["zdvWeeks"], extra: string): Dosage[] {
  const bounds =
    weeks === 2 || weeks === 6 ? { boundsDuration: { value: weeks * 7, unit: "d", system: UCUM, code: "d" } } : {};
  const syrup = dose.weightBand
    ? ` Syrup band ${dose.weightBand.volumeMl} mL of ${dose.weightBand.concentrationMgPerMl} mg/mL.`
    : "";
  return [
    {
      text: `${dose.mgPerDose} mg (${dose.administeredMgPerKg} mg/kg) ${dose.route} every ${dose.intervalHours} hours. ${extra}${syrup}`,
      route: routeConcept(dose.route),
      timing: { repeat: { frequency: 1, period: dose.intervalHours, periodUnit: "h", ...bounds } },
      doseAndRate: doseAndRate(dose.mgPerDose, "mg", "mg"),
    },
  ];
}

function routeConcept(route: "oral" | "intravenous" | "intramuscular"): CodeableConcept {
  const routes = {
    oral: ["26643006", "Oral route"],
    intravenous: ["47625008", "Intravenous route"],
    intramuscular: ["78421000", "Intramuscular route"],
  } as const;
  const [code, display] = routes[route];
  return { coding: [{ system: SNOMED, code, display }] };
}

function doseAndRate(value: string, unit: string, code: string): Dosage["doseAndRate"] {
  const doseQuantity = quantity(value, unit, code);
  return doseQuantity ? [{ doseQuantity }] : undefined;
}

function quantity(value: string, unit: string, code: string): Quantity | undefined {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return undefined;
  return { value: numeric, unit, system: UCUM, code };
}

function unlistedAnchorReason(anchor: HivPlan["anchor"]): "below-32-weeks" | "hiv-2-outside-dtg-band" | "not-listed" {
  if (anchor?.drug === "not-listed") return anchor.reason;
  return "not-listed";
}

function birthDeadline(deferred: boolean, hours: BirthDosePlan["vaccineDeadlineHours"]): string {
  if (deferred) return "Defer the first dose until hospital discharge or age 1 month.";
  if (hours === null) return "At birth.";
  return `Within ${hours} hours of birth.`;
}

function vaccineRecommendation(plan: BirthDosePlan): ImmunizationRecommendation["recommendation"][number] {
  const deferred = !plan.vaccineAtBirth;
  const deadline = birthDeadline(deferred, plan.vaccineDeadlineHours);
  const counts = plan.birthDoseCountsTowardSeries
    ? `The birth dose counts toward a ${plan.singleAntigenDoses}-dose series.`
    : `The birth dose does not count toward the series. ${plan.singleAntigenDoses} single-antigen doses are cited.`;
  const serology =
    plan.serology === "hbsag-and-anti-hbs-at-9-to-12-months"
      ? "Serology for HBsAg and anti-HBs is cited at 9 to 12 months."
      : "Infant serology is not cited for a negative mother.";
  return {
    forecastStatus: deferred
      ? { coding: [{ system: LOCAL_FORECAST, code: "deferred", display: "Deferred" }], text: deadline }
      : { coding: [{ system: FORECAST, code: "due", display: "Due" }], text: deadline },
    vaccineCode: [
      {
        coding: [{ system: CVX, code: "08", display: "hepatitis B vaccine, pediatric or pediatric/adolescent dosage" }],
      },
    ],
    description: `Pediatric single-antigen hepatitis B vaccine ${plan.pediatricSingleAntigenVolumeMl} mL intramuscularly, in a separate thigh from hepatitis B immune globulin ${plan.hbigVolumeMl} mL. Do not use the adult 1.0 mL formulation or a combination vaccine before ${plan.combinationVaccineBeforeAgeWeeks} weeks. Maternal tenofovir does not replace newborn hepatitis B immune globulin and hepatitis B vaccine. A combination schedule is not selected. ${deadline} ${counts} ${serology}`,
    series: "single-antigen",
    ...(plan.birthDoseCountsTowardSeries ? { doseNumberPositiveInt: 1 } : {}),
    seriesDosesPositiveInt: plan.singleAntigenDoses,
  };
}

function hbigRecommendation(plan: BirthDosePlan): ImmunizationRecommendation["recommendation"] {
  if (plan.hbig === "not-indicated") return [];
  const conditional = plan.hbig === "if-mother-positive-by-day-7";
  const text = conditional
    ? `Hepatitis B immune globulin ${plan.hbigVolumeMl} mL intramuscularly in a separate thigh, by day 7 of life only if the mother is HBsAg positive.`
    : `Hepatitis B immune globulin ${plan.hbigVolumeMl} mL intramuscularly in a separate thigh, within 12 hours of birth.`;
  return [
    {
      forecastStatus: conditional
        ? { coding: [{ system: LOCAL_FORECAST, code: "conditional", display: "Conditional" }], text }
        : { coding: [{ system: FORECAST, code: "due", display: "Due" }], text },
      vaccineCode: [{ coding: [{ system: CVX, code: "30", display: "hepatitis B immune globulin" }] }],
      description: text,
    },
  ];
}

function neuroGap(plan: Extract<SyphilisSuccess, { stage: "neuro" }>): string {
  if (!plan.aqueous) {
    return "Benzathine penicillin alone does not complete neurosyphilis treatment, and no aqueous course is exported.";
  }
  const parts: string[] = [];
  if (plan.unitsBelow) parts.push("below the cited 18 to 24 million units per day");
  if (plan.unitsAbove) parts.push("above the cited 18 to 24 million units per day");
  if (plan.durationShort) parts.push("shorter than the cited 10 to 14 days");
  if (plan.durationLong) parts.push("longer than the cited 10 to 14 days");
  if (parts.length === 0) {
    return "The entered neurosyphilis course does not match the cited course, so no regimen is exported.";
  }
  return `The entered aqueous course is ${parts.join(" and ")}. No regimen is exported.`;
}

function fhirDateTime(value: string): string {
  const parsed = Date.parse(value);
  if (Number.isNaN(parsed)) return new Date().toISOString();
  return new Date(parsed).toISOString();
}
