import { createPathwayMachine } from "./machine";
import { hbvPathway, hivPathway, syphilisPathway } from "./pathways";

export const pathwayMachines = {
  hiv: createPathwayMachine(hivPathway),
  syphilis: createPathwayMachine(syphilisPathway),
  hbv: createPathwayMachine(hbvPathway),
};
