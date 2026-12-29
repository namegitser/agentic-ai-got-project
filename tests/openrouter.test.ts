import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { callOpenRouter, MAX_TOKENS, OUT_OF_ROOM } from "@/backend/llm/openrouter";

// Replies used ONLY as test data, shaped like OpenRouter's.
function reply(choice: object, padding = "") {
  return new Response(padding + JSON.stringify({ choices: [choice] }), { status: 200 });
}

const messages = [{ role: "user" as const, content: "test" }];
let sent: Record<string, unknown> | null = null;

beforeEach(() => {
  vi.stubEnv("OPENROUTER_API_KEY", "test-key");
  sent = null;
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

function stubFetch(res: Response) {
  vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
    sent = JSON.parse(String(init.body));
    return res;
  });
}

describe("OpenRouter client", () => {
  it("sends the given model, the token limit, short thinking and JSON mode", async () => {
    stubFetch(reply({ finish_reason: "stop", message: { content: "{}" } }));
    await callOpenRouter(messages, "test/m1");
    expect(sent).toMatchObject({
      model: "test/m1",
      max_tokens: MAX_TOKENS,
      reasoning: { effort: "low" },
      response_format: { type: "json_object" },
    });
  });

  it("reads a reply padded with blank lines", async () => {
    stubFetch(reply({ finish_reason: "stop", message: { content: '{"a":1}' } }, "\n   \n\n   "));
    expect(await callOpenRouter(messages, "test/m1")).toEqual({ ok: true, raw: '{"a":1}' });
  });

  it("fails clearly when the model used its whole token limit and gave no answer", async () => {
    stubFetch(reply({ finish_reason: "length", message: { content: null, reasoning: "thinking…" } }, "\n  \n"));
    const result = await callOpenRouter(messages, "test/m1");
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toBe(OUT_OF_ROOM);
      expect(result.raw?.startsWith("{")).toBe(true);
    }
  });

  it("fails when the answer was cut off at the token limit, even if some text came back", async () => {
    stubFetch(reply({ finish_reason: "length", message: { content: '{"position": "half an ans' } }));
    const result = await callOpenRouter(messages, "test/m1");
    expect(result).toMatchObject({ ok: false, error: OUT_OF_ROOM });
  });

  it("still reports an empty answer and an error status as failures", async () => {
    stubFetch(reply({ finish_reason: "stop", message: { content: "" } }));
    expect(await callOpenRouter(messages, "test/m1")).toMatchObject({ ok: false, error: "the AI service returned an empty answer" });
    stubFetch(new Response("{}", { status: 404 }));
    expect(await callOpenRouter(messages, "test/m1")).toMatchObject({ ok: false, error: "the AI service returned an error (404)" });
  });
});
