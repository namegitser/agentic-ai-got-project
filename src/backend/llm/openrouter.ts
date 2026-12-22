import "server-only";

import type { ChatMessage } from "@/backend/tribunal/promptText";

const ENDPOINT = "https://openrouter.ai/api/v1/chat/completions";
export const CALL_TIMEOUT_MS = 90_000;

export type ModelResult = { ok: true; raw: string } | { ok: false; error: string; raw?: string };
export type CallModel = (messages: ChatMessage[]) => Promise<ModelResult>;

export function aiConfig(): { ready: boolean; model: string } {
  const key = process.env.OPENROUTER_API_KEY?.trim() ?? "";
  const model = process.env.OPENROUTER_MODEL?.trim() ?? "";
  return { ready: key.length > 0 && model.length > 0, model };
}

// One chat-completion call. Never throws: every problem becomes a
// failed result with a reason the user can read (SPEC.md section 8).
export const callOpenRouter: CallModel = async (messages) => {
  const key = process.env.OPENROUTER_API_KEY?.trim();
  const model = process.env.OPENROUTER_MODEL?.trim();
  if (!key || !model) return { ok: false, error: "the AI service is not set up yet" };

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
