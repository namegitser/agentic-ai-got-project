import { describe, expect, it } from "vitest";
import { multiModelVar, planModels } from "@/backend/llm/models";
import { AGENT_KEYS } from "@/shared/types";

const key = { OPENROUTER_API_KEY: "test-key" };
const seven = Object.fromEntries(AGENT_KEYS.map((k, i) => [multiModelVar(k), `test/m${i + 1}`]));

describe("model plan", () => {
  it("has no models without the API key", () => {
    expect(planModels("single", { OPENROUTER_MODEL: "test/one" }).ready).toBe(false);
    expect(planModels("multi", seven).ready).toBe(false);
  });

  it("version 1 uses OPENROUTER_MODEL for all 7", () => {
    const plan = planModels("single", { ...key, OPENROUTER_MODEL: " test/one " });
    expect(plan.ready).toBe(true);
    if (plan.ready) expect(new Set(Object.values(plan.models))).toEqual(new Set(["test/one"]));
    expect(planModels("single", key).ready).toBe(false);
  });

  it("version 2 uses one variable per participant", () => {
    expect(multiModelVar("grey_worm")).toBe("OPENROUTER_MODEL_GREY_WORM");
    const plan = planModels("multi", { ...key, ...seven });
    expect(plan.ready).toBe(true);
    if (plan.ready) expect(plan.models.judge_c).toBe("test/m7");
  });

  it("version 2 is not ready if a model is missing", () => {
    const plan = planModels("multi", { ...key, ...seven, OPENROUTER_MODEL_TYRION: "" });
    expect(plan).toEqual({ ready: false, reason: "Version 2 is not set up yet: 1 of 7 models are missing." });
  });

  it("version 2 is not ready if two participants share a model", () => {
    const plan = planModels("multi", { ...key, ...seven, OPENROUTER_MODEL_JUDGE_C: "test/m1" });
    expect(plan.ready).toBe(false);
  });

  it("version 2 does not fall back to the version 1 model", () => {
    expect(planModels("multi", { ...key, OPENROUTER_MODEL: "test/one" }).ready).toBe(false);
  });
});
