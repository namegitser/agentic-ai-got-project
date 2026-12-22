import "server-only";

import { readFile } from "node:fs/promises";
import path from "node:path";
import type { AgentKey, ChargeSheet } from "@/shared/types";
import { AGENTS } from "@/shared/types";
import { parseChargeSheetMarkdown } from "@/backend/tribunal/promptText";

// Prompt files live in /prompts at the project root. next.config.ts
// includes them in the server bundle so they exist on Vercel too.
const PROMPTS_DIR = path.join(process.cwd(), "prompts");

async function readPrompt(relative: string): Promise<string> {
  return readFile(path.join(PROMPTS_DIR, relative), "utf8");
}

export type PromptLibrary = {
  profiles: Record<AgentKey, string>;
  advocateFormat: string;
  judgeFormat: string;
};

export async function loadPromptLibrary(): Promise<PromptLibrary> {
  const keys = Object.keys(AGENTS) as AgentKey[];
  const texts = await Promise.all(keys.map((k) => readPrompt(AGENTS[k].promptFile)));
  const profiles = Object.fromEntries(keys.map((k, i) => [k, texts[i]])) as Record<AgentKey, string>;
  const [advocateFormat, judgeFormat] = await Promise.all([
    readPrompt("formats/advocate-output.md"),
    readPrompt("formats/judge-output.md"),
  ]);
  return { profiles, advocateFormat, judgeFormat };
}

export async function loadDefaultChargeSheet(): Promise<ChargeSheet> {
  return parseChargeSheetMarkdown(await readPrompt("charge-sheet.md"));
}
