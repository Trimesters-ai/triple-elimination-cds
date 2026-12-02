export const PATHWAY_IDS = ["hiv", "syphilis", "hbv"] as const;

export type PathwayId = (typeof PATHWAY_IDS)[number];

export type NodeStatus = "completed" | "active" | "locked";

export type PathwayCitation = {
  source: string;
  locator: string;
  note: string;
};

export type PathwayStep = {
  id: string;
  title: string;
  summary: string;
  status: NodeStatus;
  citation: PathwayCitation;
};

export type Pathway = {
  id: PathwayId;
  title: string;
  steps: PathwayStep[];
};

const STEP_STATUSES = ["completed", "active", "locked", "locked"] as const satisfies readonly NodeStatus[];

function summaryFor(status: NodeStatus): string {
  if (status === "completed") return "Completed placeholder step";
  if (status === "active") return "Current placeholder step";
  return "Locked until the active step is complete";
}

function createPathway(id: PathwayId, title: string): Pathway {
  return {
    id,
    title,
    steps: STEP_STATUSES.map((status, index) => {
      const number = index + 1;
      return {
        id: `${id}-${number}`,
        title: `${title} step ${number}`,
        summary: summaryFor(status),
        status,
        citation: {
          source: "Placeholder source",
          locator: `${title} step ${number}`,
          note: "Placeholder citation for this structural step. No clinical calculation is attached.",
        },
      };
    }),
  };
}

export const PATHWAYS: Record<PathwayId, Pathway> = {
  hiv: createPathway("hiv", "HIV"),
  syphilis: createPathway("syphilis", "Syphilis"),
  hbv: createPathway("hbv", "Hepatitis B"),
};

export const PATHWAY_LIST: Pathway[] = PATHWAY_IDS.map((id) => PATHWAYS[id]);

export function isPathwayId(value: string): value is PathwayId {
  return PATHWAY_IDS.some((id) => id === value);
}

export function getPathway(id: PathwayId): Pathway {
  return PATHWAYS[id];
}

export function getActiveStep(pathway: Pathway): PathwayStep {
  const step = pathway.steps.find((item) => item.status === "active");
  if (!step) {
    throw new Error(`Pathway ${pathway.id} has no active step.`);
  }
  return step;
}

export function getStep(pathway: Pathway, stepId: string): PathwayStep | undefined {
  return pathway.steps.find((step) => step.id === stepId);
}

export function isSelectableStep(pathwayId: PathwayId, stepId: string): boolean {
  const step = getStep(getPathway(pathwayId), stepId);
  return step !== undefined && step.status !== "locked";
}

export function defaultSelection(): Record<PathwayId, string> {
  return {
    hiv: getActiveStep(PATHWAYS.hiv).id,
    syphilis: getActiveStep(PATHWAYS.syphilis).id,
    hbv: getActiveStep(PATHWAYS.hbv).id,
  };
}

export function contextualNodeIds(pathway: Pathway, selectedId: string): string[] {
  const index = pathway.steps.findIndex((step) => step.id === selectedId);
  if (index < 0) return [selectedId];

  const ids = [pathway.steps[index]?.id ?? selectedId];
  const previous = pathway.steps[index - 1];
  const next = pathway.steps[index + 1];
  if (previous) ids.unshift(previous.id);
  if (next) ids.push(next.id);
  return ids;
}
