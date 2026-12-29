import "server-only";

import type { ChatMessage } from "@/backend/tribunal/promptText";
import { planModels, type ModelPlan } from "@/backend/llm/models";
import type { TribunalVersion } from "@/shared/types";

const ENDPOINT = "https://openrouter.ai/api/v1/chat/completions";
export const CALL_TIMEOUT_MS = 90_000;

// The same settings go with every call in both versions (SPEC.md 5.1).
// Many models think before they answer, and that thinking counts toward
// max_tokens, so the limit leaves room for it, and thinking is kept short.
export const MAX_TOKENS = 8000;
const REASONING = { effort: "low" } as const;
// JSON mode: models that support it can only answer with valid JSON.
// The answer is still validated in full (SPEC.md section 7).
const RESPONSE_FORMAT = { type: "json_object" } as const;
const RAW_ERROR_LIMIT = 8000;
export const OUT_OF_ROOM = "the model ran out of room before finishing its answer (token limit reached)";

export type ModelResult = { ok: true; raw: string } | { ok: false; error: string; raw?: string };
// One call to one model. The orchestrator says which model plays the agent.
export type CallModel = (messages: ChatMessage[], model: string) => Promise<ModelResult>;

// Which model plays each participant in this version, read from the
// server environment. Never includes the key.
export function modelPlan(version: TribunalVersion): ModelPlan {
  return planModels(version, process.env);
}

// One chat-completion call. Never throws: every problem becomes a
// failed result with a reason the user can read (SPEC.md section 8).
export const callOpenRouter: CallModel = async (messages, model) => {
  const key = process.env.OPENROUTER_API_KEY?.trim();
  if (!key || !model.trim()) return { ok: false, error: "the AI service is not set up yet" };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CALL_TIMEOUT_MS);
  try {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        "X-Title": "The Tribunal",
      },
      body: JSON.stringify({ model, messages, max_tokens: MAX_TOKENS, reasoning: REASONING, response_format: RESPONSE_FORMAT }),
    });
    // OpenRouter pads slow replies with blank lines before the JSON.
    const bodyText = (await res.text()).trim();
    const raw = bodyText.slice(0, RAW_ERROR_LIMIT);
    if (!res.ok) {
      return { ok: false, error: `the AI service returned an error (${res.status})`, raw };
    }
    let body: unknown;
    try {
      body = JSON.parse(bodyText);
    } catch {
      return { ok: false, error: "the AI service sent an unreadable reply", raw };
    }
    const choice = (body as { choices?: { finish_reason?: unknown; message?: { content?: unknown } }[] }).choices?.[0];
    const content = choice?.message?.content;
    // Stopped at the token limit: the answer is missing or cut off.
    if (choice?.finish_reason === "length") {
      return { ok: false, error: OUT_OF_ROOM, raw };
    }
    if (typeof content !== "string" || content.trim() === "") {
      const apiError = (body as { error?: { message?: string } }).error?.message;
      return {
        ok: false,
        error: apiError ? `the AI service returned an error (${apiError})` : "the AI service returned an empty answer",
        raw,
      };
    }
    return { ok: true, raw: content };
  } catch (err) {
    if (controller.signal.aborted) {
      return { ok: false, error: `no answer within ${CALL_TIMEOUT_MS / 1000} seconds` };
    }
    return { ok: false, error: `could not reach the AI service (${(err as Error).message})` };
  } finally {
    clearTimeout(timer);
  }
};
