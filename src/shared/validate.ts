import { z } from "zod";
import type { AdvocateOutput, ChargeSheet, JudgeOutput } from "@/shared/types";
import { VERSIONS } from "@/shared/types";

// ---------- Charge sheet (SPEC.md section 4) ----------

function field(label: string, min: number, max: number) {
  return z
    .string({ error: `${label} is required.` })
    .trim()
    .min(min, { error: min <= 1 ? `${label} is required.` : `${label} needs at least ${min} characters.` })
    .max(max, { error: `${label} can be at most ${max} characters.` });
}

export const chargeSheetSchema = z.object({
  caseId: field("Case ID", 1, 40),
  defendant: field("Defendant", 1, 200),
  deceased: field("Deceased", 1, 200),
  question: field("Question", 10, 1000),
  whatHappened: field("What happened", 10, 2000),
  agreedFacts: field("Agreed facts", 10, 8000),
  openQuestions: field("Open questions", 10, 4000),
  evidenceRules: field("Evidence rules", 10, 4000),
}) satisfies z.ZodType<ChargeSheet>;

export type FieldErrors = Partial<Record<keyof ChargeSheet, string>>;

export function validateChargeSheet(
  input: unknown,
): { ok: true; value: ChargeSheet } | { ok: false; errors: FieldErrors } {
  const result = chargeSheetSchema.safeParse(input);
  if (result.success) return { ok: true, value: result.data };
  const errors: FieldErrors = {};
  for (const issue of result.error.issues) {
    const key = issue.path[0] as keyof ChargeSheet | undefined;
    if (key && !errors[key]) errors[key] = issue.message;
  }
  return { ok: false, errors };
}

// ---------- Version (SPEC.md section 5.1) ----------

export const versionSchema = z.enum(VERSIONS, { error: "Choose version 1 or version 2." });

// ---------- Agent outputs (SPEC.md section 7) ----------

const text = (name: string) =>
  z.string({ error: `${name} is missing or not text` }).trim().min(1, { error: `${name} is empty` });

const pair = (name: string) =>
  z.object(
    { objection: text(`${name}.objection`), answer: text(`${name}.answer`) },
    { error: `${name} must have objection and answer` },
  );

export const MAX_CLOSING_WORDS = 120;

export function countWords(s: string): number {
  return s.trim().split(/\s+/).filter(Boolean).length;
}

// Extra keys are ignored; only the required ones are checked and kept.
export const advocateOutputSchema = z.object({
  position: text("position"),
  points: z
    .array(text("a point"), { error: "points must be a list" })
    .length(3, { error: "points must have exactly 3 items" }),
  strongestPointAgainst: pair("strongestPointAgainst"),
  doubt: text("doubt"),
  closing: text("closing").refine((s) => countWords(s) <= MAX_CLOSING_WORDS, {
    error: (iss) =>
      `closing is ${countWords(String(iss.input))} words (max ${MAX_CLOSING_WORDS})`,
  }),
});

export const judgeOutputSchema = z.object({
  verdict: z.enum(["JUSTIFIED", "NOT JUSTIFIED"], {
    error: 'verdict must be exactly "JUSTIFIED" or "NOT JUSTIFIED"',
  }),
  mainPrinciple: text("mainPrinciple"),
  reasons: z
    .array(text("a reason"), { error: "reasons must be a list" })
    .min(2, { error: "reasons must have at least 2 items" }),
  strongestObjection: pair("strongestObjection"),
  doubt: text("doubt"),
});

export type ParseResult<T> = { ok: true; value: T } | { ok: false; error: string };

// The model must answer with one JSON object. A single Markdown code
// fence around it is removed first (SPEC.md section 7); anything else
// that is not valid JSON is a failure.
export function extractJson(raw: string): ParseResult<unknown> {
  let s = raw.trim();
  const fence = /^```(?:json)?\s*\n([\s\S]*?)\n?```$/i.exec(s);
  if (fence) s = fence[1].trim();
  try {
    return { ok: true, value: JSON.parse(s) };
  } catch {
    return { ok: false, error: "the answer was not in the required format (not valid JSON)" };
  }
}

function parseWith<T>(schema: z.ZodType<T>, raw: string): ParseResult<T> {
  const json = extractJson(raw);
  if (!json.ok) return json;
  const result = schema.safeParse(json.value);
  if (result.success) return { ok: true, value: result.data };
  return { ok: false, error: result.error.issues[0].message };
}

export function parseAdvocateOutput(raw: string): ParseResult<AdvocateOutput> {
  return parseWith(advocateOutputSchema, raw) as ParseResult<AdvocateOutput>;
}

export function parseJudgeOutput(raw: string): ParseResult<JudgeOutput> {
  return parseWith(judgeOutputSchema, raw);
}
