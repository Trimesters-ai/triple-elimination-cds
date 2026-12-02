import { describe, expect, it } from "vitest";
import { createActor } from "xstate";

import { currentStepId } from "./engine";
import { pathwayMachines } from "./machines";
import { hbvPathway, hivPathway, syphilisPathway } from "./pathways";
import { pathwayProgressLabel, projectPathway } from "./project";
import { emptyContext, type Pathway, type PathwayContext, type PathwayEvent, type PathwayId, stepById } from "./types";

type Snapshot = { context: PathwayContext; value: unknown };

function start(id: PathwayId) {
  return createActor(pathwayMachines[id]).start();
}

function sendAll(id: PathwayId, events: PathwayEvent[]): Snapshot {
  const actor = start(id);
  for (const event of events) actor.send(event);
  const snapshot = actor.getSnapshot();
  actor.stop();
  return snapshot;
}

function expectMachineAgrees(pathway: Pathway, snapshot: Snapshot) {
  expect(String(snapshot.value)).toBe(currentStepId(pathway, snapshot.context.answers));
}

describe("dyad subject", () => {
  it("keeps every live pathway step on the maternal record", () => {
    for (const pathway of [hivPathway, syphilisPathway, hbvPathway]) {
      expect(pathway.steps.length).toBeGreaterThan(0);
      expect(pathway.steps.every((step) => step.subject === "maternal")).toBe(true);
    }
  });
});

describe("backward-edit invalidation", () => {
  it("opens every pathway on its entry step", () => {
    for (const pathway of [hivPathway, syphilisPathway, hbvPathway]) {
      const actor = start(pathway.id);
      const snapshot = actor.getSnapshot();
      expect(String(snapshot.value)).toBe(pathway.entry);
      expect(snapshot.context.answers).toEqual({});
      actor.stop();
    }
  });

  it("keeps earlier answers when the open step is answered", () => {
    const snapshot = sendAll("hiv", [
      { type: "ANSWER", stepId: "known", value: "no" },
      { type: "ANSWER", stepId: "documented", value: "nonreactive" },
    ]);

    expect(snapshot.context.answers).toEqual({ known: "no", documented: "nonreactive" });
    expect(snapshot.context.clearedStepIds).toEqual([]);
    expectMachineAgrees(hivPathway, snapshot);
    expect(String(snapshot.value)).toBe("repeat-due");
  });

  it("ignores an answer event for a step that is no longer open", () => {
    const actor = start("hiv");
    actor.send({ type: "ANSWER", stepId: "known", value: "no" });
    actor.send({ type: "ANSWER", stepId: "documented", value: "nonreactive" });
    const before = actor.getSnapshot().context.answers;
    actor.send({ type: "ANSWER", stepId: "known", value: "yes" });
    expect(actor.getSnapshot().context.answers).toEqual(before);
    actor.stop();
  });

  it("clears HIV answers after the revised step and moves the tree", () => {
    const events: PathwayEvent[] = [
      { type: "ANSWER", stepId: "known", value: "no" },
      { type: "ANSWER", stepId: "documented", value: "nonreactive" },
      { type: "ANSWER", stepId: "repeat-due", value: "now" },
      { type: "ANSWER", stepId: "repeat-now", value: "reactive" },
    ];
    const before = sendAll("hiv", events);
    expect(before.context.answers).toEqual({
      known: "no",
      documented: "nonreactive",
      "repeat-due": "now",
      "repeat-now": "reactive",
    });
    expect(String(before.value)).toBe("art-reactive");

    const after = sendAll("hiv", [...events, { type: "REVISE", stepId: "documented", value: "reactive" }]);
    expect(after.context.answers).toEqual({ known: "no", documented: "reactive" });
    expect(after.context.revisedStepId).toBe("documented");
    expect(after.context.clearedStepIds).toEqual(["repeat-due", "repeat-now"]);
    expect(after.context.answers["repeat-due"]).toBeUndefined();
    expect(after.context.answers["repeat-now"]).toBeUndefined();
    expectMachineAgrees(hivPathway, after);

    const projected = projectPathway(hivPathway, after.context, "documented", () => undefined);
    expect(projected.currentId).toBe("art-reactive");
    expect(projected.nodes.find((node) => node.id === "documented")?.data).toMatchObject({
      editing: true,
      status: "passed",
    });
    expect(projected.nodes.find((node) => node.id === "repeat-due")?.data.status).toBe("not-this-path");
    expect(projected.nodes.find((node) => node.id === "repeat-now")?.data.status).toBe("not-this-path");
    expect(projected.nodes.find((node) => node.id === "art-reactive")?.data.status).toBe("here");
    expect(projected.nodes.find((node) => node.id === "documented")?.data.recordedAnswer).toBe(
      "Result this pregnancy: Reactive",
    );
    expect(projected.nodes.find((node) => node.id === "art-reactive")?.data.outcome).toBe(true);
    expect(pathwayProgressLabel(projected.nodes)).toBe("Pathway Complete · 2 Steps Verified");
    const trajectory = projected.edges.find((edge) => edge.id === "documented:reactive");
    expect(trajectory?.animated).toBe(true);
    expect(trajectory?.style).toMatchObject({ stroke: "var(--foreground)", strokeWidth: 3 });
    expect(trajectory?.markerEnd).toMatchObject({
      type: "arrowclosed",
      color: "var(--foreground)",
      width: 18,
      height: 18,
    });
    expect(projected.edges.find((edge) => edge.id === "documented:nonreactive")?.style).toMatchObject({
      strokeWidth: 1.5,
      strokeDasharray: "5 5",
    });
  });

  it("counts the open question without treating later branches as remaining steps", () => {
    const entry = projectPathway(hivPathway, emptyContext, null, () => undefined);
    expect(pathwayProgressLabel(entry.nodes)).toBe("Step 1 · 0 Completed");
    expect(entry.nodes.find((node) => node.id === "documented")?.domAttributes).toEqual({ "aria-disabled": true });

    const snapshot = sendAll("hiv", [
      { type: "ANSWER", stepId: "known", value: "no" },
      { type: "ANSWER", stepId: "documented", value: "nonreactive" },
    ]);
    const projected = projectPathway(hivPathway, snapshot.context, null, () => undefined);
    expect(pathwayProgressLabel(projected.nodes)).toBe("Step 3 · 2 Completed");
    expect(projected.nodes.find((node) => node.id === "repeat-due")?.data.outcome).toBe(false);
    expect(projected.edges.find((edge) => edge.id === "repeat-due:now")?.style).toEqual({
      stroke: "var(--muted-foreground)",
      strokeWidth: 1.5,
    });
    expect(projected.nodes.find((node) => node.id === "known")?.data.recordedAnswer).toBe("Already diagnosed: No");
  });

  it("keeps later HIV answers when the revised choice does not change", () => {
    const snapshot = sendAll("hiv", [
      { type: "ANSWER", stepId: "known", value: "no" },
      { type: "ANSWER", stepId: "documented", value: "nonreactive" },
      { type: "ANSWER", stepId: "repeat-due", value: "now" },
      { type: "REVISE", stepId: "documented", value: "nonreactive" },
    ]);

    expect(snapshot.context.answers).toEqual({
      known: "no",
      documented: "nonreactive",
      "repeat-due": "now",
    });
    expect(snapshot.context.clearedStepIds).toEqual([]);
    expect(snapshot.context.revisedStepId).toBeNull();
    expectMachineAgrees(hivPathway, snapshot);
  });

  it("clears syphilis answers after a revised confirmatory pair", () => {
    const events: PathwayEvent[] = [
      { type: "ANSWER", stepId: "window", value: "before-28" },
      { type: "ANSWER", stepId: "first-test", value: "documented" },
      { type: "ANSWER", stepId: "exposure", value: "no" },
      { type: "ANSWER", stepId: "loss", value: "no" },
      { type: "ANSWER", stepId: "pair", value: "yes" },
      { type: "ANSWER", stepId: "stage", value: "early" },
    ];
    const after = sendAll("syphilis", [...events, { type: "REVISE", stepId: "pair", value: "no" }]);

    expect(after.context.answers).toEqual({
      window: "before-28",
      "first-test": "documented",
      exposure: "no",
      loss: "no",
      pair: "no",
    });
    expect(after.context.clearedStepIds).toEqual(["stage"]);
    expect(String(after.value)).toBe("screening-complete");
    expect(stepById(syphilisPathway, "regimen-early")?.choices).toEqual([]);
    expectMachineAgrees(syphilisPathway, after);
    const stage = projectPathway(syphilisPathway, after.context, null, () => undefined).nodes.find(
      (node) => node.id === "stage",
    );
    expect(stage?.data.status).toBe("not-this-path");
  });

  it("clears hepatitis B answers after the revised DNA step", () => {
    const events: PathwayEvent[] = [
      { type: "ANSWER", stepId: "hbsag", value: "positive" },
      { type: "ANSWER", stepId: "dna", value: "at-line" },
      { type: "ANSWER", stepId: "timing", value: "from-28" },
    ];
    const after = sendAll("hbv", [...events, { type: "REVISE", stepId: "dna", value: "below" }]);

    expect(after.context.answers).toEqual({ hbsag: "positive", dna: "below" });
    expect(after.context.clearedStepIds).toEqual(["timing"]);
    expect(String(after.value)).toBe("dna-below");
    expectMachineAgrees(hbvPathway, after);

    const projected = projectPathway(hbvPathway, after.context, null, () => undefined);
    expect(projected.nodes.find((node) => node.id === "timing")?.data.status).toBe("not-this-path");
    expect(projected.nodes.find((node) => node.id === "dna-below")?.data.status).toBe("here");
    expect(projected.nodes.find((node) => node.id === "tx-late")?.data.status).toBe("not-this-path");
  });

  it("clears the whole tail when the entry answer changes", () => {
    const after = sendAll("hiv", [
      { type: "ANSWER", stepId: "known", value: "no" },
      { type: "ANSWER", stepId: "documented", value: "prenatal-missing" },
      { type: "ANSWER", stepId: "catchup", value: "nonreactive" },
      { type: "REVISE", stepId: "known", value: "yes" },
    ]);

    expect(after.context.answers).toEqual({ known: "yes" });
    expect(after.context.clearedStepIds).toEqual(["documented", "catchup"]);
    expect(String(after.value)).toBe("art-known");
    expectMachineAgrees(hivPathway, after);
  });
});
