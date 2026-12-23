// The run protocol (SPEC.md section 6). It depends only on the
// interfaces below, so tests can drive it without a network or database.

import type { CallModel } from "@/backend/llm/openrouter";
import type { PromptLibrary } from "@/backend/tribunal/promptFiles";
import { buildAdvocateMessages, buildJudgeMessages } from "@/backend/tribunal/promptText";
import { parseAdvocateOutput, parseJudgeOutput } from "@/shared/validate";
import type {
  AdvocateKey,
  AdvocateOutput,
  AgentKey,
  ChargeSheet,
  JudgeOutput,
  RunStatus,
} from "@/shared/types";
import { ADVOCATE_KEYS, AGENT_KEYS, AGENTS, JUDGE_KEYS } from "@/shared/types";

export type RunStore = {
  markRunning(agent: AgentKey): Promise<void>;
  saveOk(agent: AgentKey, content: AdvocateOutput | JudgeOutput, raw: string): Promise<void>;
  saveFailed(agent: AgentKey, error: string, raw?: string): Promise<void>;
  saveSkipped(agent: AgentKey, reason: string): Promise<void>;
  finishRun(status: Exclude<RunStatus, "running">, error?: string): Promise<void>;
};

export type RunDeps = {
  sheet: ChargeSheet;
  library: PromptLibrary;
  callModel: CallModel;
  // The model that plays each agent: one for all 7 in version 1,
  // seven different ones in version 2 (SPEC.md section 5.1).
  models: Record<AgentKey, string>;
  store: RunStore;
};

type Outcome<T> = { ok: true; value: T } | { ok: false; error: string };

// Reason given to every agent that had not finished when an unexpected
// error ended the run (SPEC.md section 8).
export const STOPPED_REASON = "the run stopped unexpectedly before it finished";

async function runAgent<T extends AdvocateOutput | JudgeOutput>(
  agent: AgentKey,
  messages: Parameters<CallModel>[0],
  parse: (raw: string) => { ok: true; value: T } | { ok: false; error: string },
  deps: RunDeps,
  finished: Set<AgentKey>,
): Promise<Outcome<T>> {
  await deps.store.markRunning(agent);
  const result = await deps.callModel(messages, deps.models[agent]);
  if (!result.ok) {
    await deps.store.saveFailed(agent, result.error, result.raw);
    finished.add(agent);
    return { ok: false, error: result.error };
  }
  const parsed = parse(result.raw);
  if (!parsed.ok) {
    await deps.store.saveFailed(agent, parsed.error, result.raw);
    finished.add(agent);
    return { ok: false, error: parsed.error };
  }
  await deps.store.saveOk(agent, parsed.value, result.raw);
  finished.add(agent);
  return parsed;
}

// Like Promise.all, but waits for every task to settle before throwing,
// so no agent can still be writing after the run has been ended.
async function settleAll<T>(tasks: Promise<T>[]): Promise<T[]> {
  const results = await Promise.allSettled(tasks);
  const rejected = results.find((r): r is PromiseRejectedResult => r.status === "rejected");
  if (rejected) throw rejected.reason;
  return results.map((r) => (r as PromiseFulfilledResult<T>).value);
}

export async function runTribunal(deps: RunDeps): Promise<RunStatus> {
  const { sheet, library, store } = deps;
  // Agents whose final state (ok, failed or skipped) has been saved.
  const finished = new Set<AgentKey>();
  try {
    // Stage 1: four advocates at the same time, each alone.
    const advocateResults = await settleAll(
      ADVOCATE_KEYS.map((key) =>
        runAgent(
          key,
          buildAdvocateMessages(library.profiles[key], sheet, library.advocateFormat),
          parseAdvocateOutput,
          deps,
          finished,
        ),
      ),
    );

    // Gate: judges need all four arguments.
    const failedAdvocates = ADVOCATE_KEYS.filter((_, i) => !advocateResults[i].ok);
    if (failedAdvocates.length > 0) {
      const names = failedAdvocates.map((k) => AGENTS[k].name).join(", ");
      const reason = `Not run: an advocate failed (${names}).`;
      await settleAll(
        JUDGE_KEYS.map(async (j) => {
          await store.saveSkipped(j, reason);
          finished.add(j);
        }),
      );
      await store.finishRun("failed", `Advocate failed: ${names}. No verdicts were produced.`);
      return "failed";
    }

    const advocates = Object.fromEntries(
      ADVOCATE_KEYS.map((k, i) => {
        const r = advocateResults[i];
        if (!r.ok) throw new Error("unreachable");
        return [k, r.value];
      }),
    ) as Record<AdvocateKey, AdvocateOutput>;

    // Stage 2: three judges at the same time. Each prompt is built from
    // the advocates only, before any judge has answered.
    const judgeResults = await settleAll(
      JUDGE_KEYS.map((key) =>
        runAgent(
          key,
          buildJudgeMessages(library.profiles[key], sheet, advocates, library.judgeFormat),
          parseJudgeOutput,
          deps,
          finished,
        ),
      ),
    );

    const okJudges = judgeResults.filter((r) => r.ok).length;
    const status: Exclude<RunStatus, "running"> =
      okJudges === JUDGE_KEYS.length ? "completed" : okJudges === 0 ? "failed" : "partial";
    await store.finishRun(status, status === "failed" ? "All three judges failed. No verdicts were produced." : undefined);
    return status;
  } catch (err) {
    // An unexpected error (for example the database) must still end the
    // run as failed, never leave it looking like it is running. Agents
    // that had not finished are failed too, so none keeps "Working…".
    const message = `Unexpected error: ${(err as Error).message}`;
    const unfinished = AGENT_KEYS.filter((k) => !finished.has(k));
    await Promise.allSettled(unfinished.map((k) => store.saveFailed(k, STOPPED_REASON)));
    try {
      await store.finishRun("failed", message);
    } catch {
      // Nothing more we can do; the stale "running" run is reported by the API.
    }
    return "failed";
  }
}
