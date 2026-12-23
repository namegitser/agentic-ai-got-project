// Which model plays which participant, per version (SPEC.md section 5.1).
// Pure: it takes the environment as a parameter, so tests can call it.

import type { AgentKey, TribunalVersion } from "@/shared/types";
import { AGENT_KEYS } from "@/shared/types";

type Env = Record<string, string | undefined>;

export type ModelPlan =
  | { ready: true; models: Record<AgentKey, string> }
  | { ready: false; reason: string };

// Version 2 reads one variable per participant, e.g. OPENROUTER_MODEL_JON_SNOW.
export function multiModelVar(agent: AgentKey): string {
  return `OPENROUTER_MODEL_${agent.toUpperCase()}`;
}

const read = (env: Env, name: string) => env[name]?.trim() ?? "";

export function planModels(version: TribunalVersion, env: Env): ModelPlan {
  if (!read(env, "OPENROUTER_API_KEY")) {
    return { ready: false, reason: "The AI service is not set up yet." };
  }

  if (version === "single") {
    // Version 1: the same model for all 7 calls.
    const model = read(env, "OPENROUTER_MODEL");
    if (!model) return { ready: false, reason: "Version 1 is not set up yet: no model is chosen." };
    return { ready: true, models: Object.fromEntries(AGENT_KEYS.map((k) => [k, model])) as Record<AgentKey, string> };
  }

  // Version 2: seven different models, one per participant.
  const models = Object.fromEntries(AGENT_KEYS.map((k) => [k, read(env, multiModelVar(k))])) as Record<AgentKey, string>;
  const missing = AGENT_KEYS.filter((k) => !models[k]);
  if (missing.length > 0) {
    return { ready: false, reason: `Version 2 is not set up yet: ${missing.length} of 7 models are missing.` };
  }
  if (new Set(Object.values(models)).size !== AGENT_KEYS.length) {
    return { ready: false, reason: "Version 2 is not set up correctly: the 7 models must all be different." };
  }
  return { ready: true, models };
}
