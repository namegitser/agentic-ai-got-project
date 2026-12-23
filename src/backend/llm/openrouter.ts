import "server-only";

import type { ChatMessage } from "@/backend/tribunal/promptText";
import { planModels, type ModelPlan } from "@/backend/llm/models";
import type { TribunalVersion } from "@/shared/types";

const ENDPOINT = "https://openrouter.ai/api/v1/chat/completions";
export const CALL_TIMEOUT_MS = 90_000;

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
      body: JSON.stringify({ model, messages, max_tokens: 2500 }),
    });
    const bodyText = await res.text();
    if (!res.ok) {
      return { ok: false, error: `the AI service returned an error (${res.status})`, raw: bodyText.slice(0, 2000) };
    }
    let body: unknown;
    try {
      body = JSON.parse(bodyText);
    } catch {
      return { ok: false, error: "the AI service sent an unreadable reply", raw: bodyText.slice(0, 2000) };
    }
    const choice = (body as { choices?: { message?: { content?: unknown } }[] }).choices?.[0];
    const content = choice?.message?.content;
    if (typeof content !== "string" || content.trim() === "") {
      const apiError = (body as { error?: { message?: string } }).error?.message;
      return {
        ok: false,
        error: apiError ? `the AI service returned an error (${apiError})` : "the AI service returned an empty answer",
        raw: bodyText.slice(0, 2000),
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
