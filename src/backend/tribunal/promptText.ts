// Pure prompt building: no file or network access, so it can be unit
// tested. SPEC.md section 6 says exactly what each call may contain.

import type {
  AdvocateKey,
  AdvocateOutput,
  ChargeSheet,
} from "@/shared/types";
import { ADVOCATE_KEYS, AGENTS } from "@/shared/types";

export type ChatMessage = { role: "system" | "user"; content: string };

const FIELD_ORDER: (keyof ChargeSheet)[] = [
  "caseId",
  "defendant",
  "deceased",
  "question",
  "whatHappened",
  "agreedFacts",
  "openQuestions",
  "evidenceRules",
];

const FIELD_TITLES: Record<keyof ChargeSheet, string> = {
  caseId: "Case ID",
  defendant: "Defendant",
  deceased: "Deceased",
  question: "Question",
  whatHappened: "What happened",
  agreedFacts: "Agreed facts",
  openQuestions: "Open questions",
  evidenceRules: "Rules for using evidence",
};

// Reads prompts/charge-sheet.md: each "## fieldName" heading starts a field.
export function parseChargeSheetMarkdown(md: string): ChargeSheet {
  const sheet: Partial<ChargeSheet> = {};
  const parts = md.replace(/\r\n/g, "\n").split(/^## +/m).slice(1);
  for (const part of parts) {
    const newline = part.indexOf("\n");
    const key = part.slice(0, newline).trim() as keyof ChargeSheet;
    if (FIELD_ORDER.includes(key)) sheet[key] = part.slice(newline + 1).trim();
  }
  for (const key of FIELD_ORDER) {
    if (!sheet[key]) throw new Error(`charge-sheet.md is missing the "## ${key}" section`);
  }
  return sheet as ChargeSheet;
}

export function renderChargeSheet(sheet: ChargeSheet): string {
  const body = FIELD_ORDER.map((k) => `### ${FIELD_TITLES[k]}\n\n${sheet[k]}`).join("\n\n");
  return `# Charge sheet\n\nAllowed verdicts: JUSTIFIED or NOT JUSTIFIED.\n\n${body}`;
}

// An advocate sees: its own profile, the charge sheet, the advocate format.
export function buildAdvocateMessages(
  profile: string,
  sheet: ChargeSheet,
  advocateFormat: string,
): ChatMessage[] {
  return [
    { role: "system", content: profile.trim() },
    {
      role: "user",
      content: `${renderChargeSheet(sheet)}\n\n---\n\n${advocateFormat.trim()}`,
    },
  ];
}

export function renderAdvocateArgument(key: AdvocateKey, out: AdvocateOutput): string {
  const a = AGENTS[key];
  return [
    `## ${a.name} (${a.side})`,
    `Position: ${out.position}`,
    `Points:\n1. ${out.points[0]}\n2. ${out.points[1]}\n3. ${out.points[2]}`,
    `Strongest point against: ${out.strongestPointAgainst.objection}\nAnswer: ${out.strongestPointAgainst.answer}`,
    `Doubt: ${out.doubt}`,
    `Closing: ${out.closing}`,
  ].join("\n\n");
}

// A judge sees: its own profile, the charge sheet, the four advocate
// arguments in fixed order, the judge format. Nothing from other judges:
// the function has no parameter that could carry a judge's output.
export function buildJudgeMessages(
  profile: string,
  sheet: ChargeSheet,
  advocates: Record<AdvocateKey, AdvocateOutput>,
  judgeFormat: string,
): ChatMessage[] {
  const args = ADVOCATE_KEYS.map((k) => renderAdvocateArgument(k, advocates[k])).join("\n\n---\n\n");
  return [
    { role: "system", content: profile.trim() },
    {
      role: "user",
      content: `${renderChargeSheet(sheet)}\n\n---\n\n# The four arguments\n\n${args}\n\n---\n\n${judgeFormat.trim()}`,
    },
  ];
}

