import { describe, expect, it } from "vitest";
import type { CallModel } from "@/backend/llm/openrouter";
import type { ChatMessage } from "@/backend/tribunal/promptText";
import { parseChargeSheetMarkdown } from "@/backend/tribunal/promptText";
import { runTribunal, STOPPED_REASON, type RunStore } from "@/backend/tribunal/orchestrator";
import type { AgentKey } from "@/shared/types";
import { goodAdvocate, goodJudge, library, oneModel, sevenModels, sheet } from "./fixtures";
import { readFileSync } from "node:fs";

type Event = { type: string; agent?: AgentKey; detail?: string };

function memoryStore() {
  const events: Event[] = [];
  const store: RunStore = {
    async markRunning(agent) { events.push({ type: "running", agent }); },
    async saveOk(agent) { events.push({ type: "ok", agent }); },
    async saveFailed(agent, error) { events.push({ type: "failed", agent, detail: error }); },
    async saveSkipped(agent, reason) { events.push({ type: "skipped", agent, detail: reason }); },
    async finishRun(status, error) { events.push({ type: "finish", detail: `${status}${error ? `: ${error}` : ""}` }); },
  };
  return { store, events };
}

// Which agent a call is for: its system message is "PROFILE:<key>".
const agentOf = (messages: ChatMessage[]) => messages[0].content.replace("PROFILE:", "") as AgentKey;

function fakeModel(override: Partial<Record<AgentKey, Awaited<ReturnType<CallModel>>>> = {}) {
  const calls: ChatMessage[][] = [];
  const call: CallModel = async (messages) => {
    calls.push(messages);
    const agent = agentOf(messages);
    if (override[agent]) return override[agent]!;
    const body = agent.startsWith("judge_") ? goodJudge : goodAdvocate;
    return { ok: true, raw: JSON.stringify(body) };
  };
  return { call, calls };
}

describe("run protocol", () => {
  it("calls each of the 7 agents exactly once and completes", async () => {
    const { store, events } = memoryStore();
    const model = fakeModel();
    const status = await runTribunal({ sheet, library, models: oneModel, callModel: model.call, store });
    expect(status).toBe("completed");
    expect(model.calls.map(agentOf).sort()).toEqual(
      ["daenerys", "grey_worm", "jon_snow", "judge_a", "judge_b", "judge_c", "tyrion"],
    );
    expect(events.filter((e) => e.type === "ok")).toHaveLength(7);
    expect(events.at(-1)).toEqual({ type: "finish", detail: "completed" });
  });

  it("starts judges only after all advocates finished", async () => {
    const order: string[] = [];
    const { store } = memoryStore();
    const call: CallModel = async (messages) => {
      const agent = agentOf(messages);
      order.push(`start:${agent}`);
      await new Promise((r) => setTimeout(r, agent.startsWith("judge_") ? 1 : 5));
      order.push(`end:${agent}`);
      return { ok: true, raw: JSON.stringify(agent.startsWith("judge_") ? goodJudge : goodAdvocate) };
    };
    await runTribunal({ sheet, library, models: oneModel, callModel: call, store });
    const lastAdvocateEnd = Math.max(...["jon_snow", "tyrion", "daenerys", "grey_worm"].map((a) => order.indexOf(`end:${a}`)));
    const firstJudgeStart = Math.min(...["judge_a", "judge_b", "judge_c"].map((j) => order.indexOf(`start:${j}`)));
    expect(firstJudgeStart).toBeGreaterThan(lastAdvocateEnd);
  });

  it("gives each advocate only its profile, the charge sheet and the advocate format", async () => {
    const { store } = memoryStore();
    const model = fakeModel();
    await runTribunal({ sheet, library, models: oneModel, callModel: model.call, store });
    const jon = model.calls.find((m) => agentOf(m) === "jon_snow")!;
    expect(jon).toHaveLength(2);
    const all = jon.map((m) => m.content).join("\n");
    expect(all).toContain(sheet.agreedFacts);
    expect(all).toContain("FORMAT:advocate");
    for (const other of ["tyrion", "daenerys", "grey_worm", "judge_a", "judge_b", "judge_c"]) {
      expect(all).not.toContain(`PROFILE:${other}`);
    }
  });

  it("never shows a judge another judge's output", async () => {
    const { store } = memoryStore();
    const model = fakeModel();
    await runTribunal({ sheet, library, models: oneModel, callModel: model.call, store });
    const judgeCalls = model.calls.filter((m) => agentOf(m).startsWith("judge_"));
    expect(judgeCalls).toHaveLength(3);
    for (const messages of judgeCalls) {
      const all = messages.map((m) => m.content).join("\n");
      // Gets all four arguments...
      for (const name of ["Jon Snow", "Tyrion Lannister", "Daenerys Targaryen", "Grey Worm"]) {
        expect(all).toContain(`## ${name}`);
      }
      // ...but nothing a judge wrote, and no other judge's profile.
      expect(all).not.toContain(goodJudge.mainPrinciple);
      expect(all).not.toContain(goodJudge.doubt);
      expect(all).not.toContain(goodJudge.strongestObjection.answer);
      const self = agentOf(messages);
      for (const j of ["judge_a", "judge_b", "judge_c"].filter((j) => j !== self)) {
        expect(all).not.toContain(`PROFILE:${j}`);
      }
    }
  });

  it("skips the judges and fails the run when an advocate fails", async () => {
    const { store, events } = memoryStore();
    const model = fakeModel({ tyrion: { ok: false, error: "no answer within 90 seconds" } });
    const status = await runTribunal({ sheet, library, models: oneModel, callModel: model.call, store });
    expect(status).toBe("failed");
    expect(model.calls.map(agentOf).some((a) => a.startsWith("judge_"))).toBe(false);
    expect(events).toContainEqual({ type: "failed", agent: "tyrion", detail: "no answer within 90 seconds" });
    expect(events.filter((e) => e.type === "skipped").map((e) => e.agent).sort()).toEqual(["judge_a", "judge_b", "judge_c"]);
    expect(events.at(-1)?.detail).toMatch(/^failed: Advocate failed: Tyrion Lannister/);
  });

  it("marks a badly formatted answer as failed, with the reason", async () => {
    const { store, events } = memoryStore();
    const model = fakeModel({ judge_b: { ok: true, raw: JSON.stringify({ ...goodJudge, verdict: "MOSTLY JUSTIFIED" }) } });
    const status = await runTribunal({ sheet, library, models: oneModel, callModel: model.call, store });
    expect(status).toBe("partial");
    const failed = events.find((e) => e.type === "failed");
    expect(failed?.agent).toBe("judge_b");
    expect(failed?.detail).toMatch(/exactly "JUSTIFIED" or "NOT JUSTIFIED"/);
    expect(events.filter((e) => e.type === "ok").map((e) => e.agent)).not.toContain("judge_b");
  });

  it("fails the run when all three judges fail", async () => {
    const { store } = memoryStore();
    const bad = { ok: false as const, error: "the AI service returned an error (500)" };
    const model = fakeModel({ judge_a: bad, judge_b: bad, judge_c: bad });
    expect(await runTribunal({ sheet, library, models: oneModel, callModel: model.call, store })).toBe("failed");
  });

  it("ends the run as failed if the store throws", async () => {
    const { store, events } = memoryStore();
    store.saveOk = async () => { throw new Error("database down"); };
    const status = await runTribunal({ sheet, library, models: oneModel, callModel: fakeModel().call, store });
    expect(status).toBe("failed");
    expect(events.at(-1)?.detail).toMatch(/^failed: Unexpected error: database down/);
  });

  it("leaves no agent unfinished and writes nothing after an unexpected error ends the run", async () => {
    const { store, events } = memoryStore();
    const saveOk = store.saveOk;
    // Tyrion's save fails at once; the other advocates are still answering.
    store.saveOk = async (agent, content, raw) => {
      if (agent === "tyrion") throw new Error("database down");
      return saveOk(agent, content, raw);
    };
    const call: CallModel = async (messages) => {
      const agent = agentOf(messages);
      await new Promise((r) => setTimeout(r, agent === "tyrion" ? 0 : 10));
      return { ok: true, raw: JSON.stringify(goodAdvocate) };
    };
    const status = await runTribunal({ sheet, library, models: oneModel, callModel: call, store });
    expect(status).toBe("failed");

    // The run's end is the last thing written.
    expect(events.at(-1)?.type).toBe("finish");
    // Every agent ends ok, failed or skipped: none is left waiting or working.
    const final = new Map<AgentKey, string>();
    for (const e of events) if (e.agent) final.set(e.agent, e.type);
    for (const agent of ["jon_snow", "tyrion", "daenerys", "grey_worm", "judge_a", "judge_b", "judge_c"] as AgentKey[]) {
      expect(["ok", "failed", "skipped"]).toContain(final.get(agent));
    }
    expect(events).toContainEqual({ type: "failed", agent: "tyrion", detail: STOPPED_REASON });
    expect(events).toContainEqual({ type: "failed", agent: "judge_a", detail: STOPPED_REASON });
  });
});

describe("charge sheet file", () => {
  it("parses prompts/charge-sheet.md into all eight fields", () => {
    const parsed = parseChargeSheetMarkdown(readFileSync("prompts/charge-sheet.md", "utf8"));
    expect(parsed.caseId).toBe("TRB-JS-001");
    expect(parsed.agreedFacts).toContain("Drogon");
    expect(Object.values(parsed).every((v) => v.length > 0)).toBe(true);
  });
});

describe("two versions: who plays the seven", () => {
  async function modelsUsed(models: typeof oneModel) {
    const used: Partial<Record<AgentKey, string>> = {};
    const call: CallModel = async (messages, model) => {
      const agent = agentOf(messages);
      used[agent] = model;
      return { ok: true, raw: JSON.stringify(agent.startsWith("judge_") ? goodJudge : goodAdvocate) };
    };
    const { store } = memoryStore();
    const status = await runTribunal({ sheet, library, callModel: call, models, store });
    return { status, used };
  }

  it("version 1 sends all 7 calls to the same model", async () => {
    const { status, used } = await modelsUsed(oneModel);
    expect(status).toBe("completed");
    expect(Object.keys(used)).toHaveLength(7);
    expect(new Set(Object.values(used))).toEqual(new Set(["test/one"]));
  });

  it("version 2 sends each agent to its own model, and the rest is unchanged", async () => {
    const { status, used } = await modelsUsed(sevenModels);
    expect(status).toBe("completed");
    expect(used).toEqual(sevenModels);
    expect(new Set(Object.values(used)).size).toBe(7);
  });
});
